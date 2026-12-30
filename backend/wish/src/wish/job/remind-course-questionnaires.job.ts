import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import { ReminderTime } from '@o-scl/domain/task/contract';
import {
  COURSE_ROUND_TURN,
  OpenCourseRoundsDqs,
  RemindCourseQuestionnairesJobDef,
  type WishModuleDef,
  WishSelectionDqs,
} from '@o-scl/domain/wish';
import type { Timestamp } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';
import { PolisSilence } from './polis-silence';

/**
 * Напоминания о незаконченных анкетах: кто молчит и с какого мига, говорит polis,
 * пора ли — `WishAr.needsReminder`. Ночью ступень не теряется: в девять она та же.
 *
 * @see ./remind-course-questionnaires.job.test.ts
 */
export class RemindCourseQuestionnairesJob extends JobFromDef<
  typeof RemindCourseQuestionnairesJobDef,
  WishDeps
> {
  private readonly silence: PolisSilence;

  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(RemindCourseQuestionnairesJobDef, deps, module);
    this.silence = new PolisSilence({
      ...{ logger: deps.app.logger, name: this.def.name },
      later: 'об анкетах напомнит один из следующих прогонов',
    });
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = this.now();
    if (new ReminderTime(at).slot() === undefined) {
      return { processed: 0, failed: 0 };
    }
    const progress = await this.call(
      ListRoundProgressUcDef,
      {},
      this.caller,
      job.trace,
    );
    if (!progress.ok) {
      const isSilent = this.silence.isIn(progress.error);
      return { processed: 0, failed: isSilent ? 0 : 1 };
    }
    this.silence.over();
    const rounds = new OpenCourseRoundsDqs(
      progress.value.items,
      this.resolve.roundsMovedAt(),
    );
    return this.resolve.taskTurns.run(COURSE_ROUND_TURN, () =>
      this.remind(rounds, at, job),
    );
  }

  private async remind(
    rounds: OpenCourseRoundsDqs,
    at: Timestamp,
    job: JobRun,
  ): Promise<JobReport> {
    const { wishes } = this.resolve;
    const known = new WishSelectionDqs(await wishes.findAllByKind('course'));
    const due = rounds.own().flatMap((round) => {
      const wish = known.awaiting(round);
      return wish?.needsReminder(at, round.idleSince) ? [{ wish, round }] : [];
    });
    return job.forEach(due, async ({ wish, round }, uow) => {
      const res = wish.remind(at, round);
      if (res.ok) uow.register(wish, wishes);
      return res;
    });
  }
}
