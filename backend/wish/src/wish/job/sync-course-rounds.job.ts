import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  CloseRoundUcDef,
  GetRoundUcDef,
  ListRoundProgressUcDef,
  ListRoundsUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_CLOSE_REASON,
  COURSE_ROUND_OCCASION,
  COURSE_ROUND_TURN,
  CourseRoundDqs,
  type OpenCourseRound,
  OpenCourseRoundsDqs,
  SyncCourseRoundsJobDef,
  type UnrecordedRound,
  type WishModuleDef,
  WishSelectionDqs,
} from '@o-scl/domain/wish';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';
import { CourseWishSettlement } from '../course-wish-settlement';
import { PolisSilence } from './polis-silence';

type Step = (uow: UnitOfWork) => Promise<Result<void, DomainError>>;

/**
 * Желания и круги polis, которые разошлись. Круг старше часа, а желания к нему нет —
 * закрыть: иначе человека вечно звали бы в анкету, которой не ждут. Желание ждёт
 * круг, которого среди открытых нет, — спросить, чем кончился, и решить. Круг в
 * желании не записан и открытого нет — найти кончившийся по человеку и курсу.
 *
 * Очередь — на один шаг: «Готово» человека не ждёт весь прогон. Polis замолчал —
 * прогон кончается, следующий продолжит; такой прогон не чист (`failed`), и сверка
 * при запуске (`PolisFeed`) повторит его, не дожидаясь часа.
 *
 * @see ./sync-course-rounds.job.test.ts
 */
export class SyncCourseRoundsJob extends JobFromDef<
  typeof SyncCourseRoundsJobDef,
  WishDeps
> {
  private readonly silence: PolisSilence;

  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(SyncCourseRoundsJobDef, deps, module);
    this.silence = new PolisSilence({
      ...{ logger: deps.app.logger, name: this.def.name },
      later: 'анкеты с желаниями сведёт один из следующих прогонов',
    });
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const { trace } = job;
    const { wishes, isMovedRound } = this.resolve;
    const progress = await this.call(
      ListRoundProgressUcDef,
      {},
      this.caller,
      trace,
    );
    if (!progress.ok) {
      this.silence.isIn(progress.error);
      return { processed: 0, failed: 1 };
    }
    const rounds = new OpenCourseRoundsDqs(progress.value.items);
    const known = await wishes.findAllByKind('course');
    const selection = new WishSelectionDqs(known);
    const orphans = rounds
      .olderThanHour(this.now(), isMovedRound)
      .filter((round) => !selection.awaiting(round));
    const ended = known.flatMap((wish) => {
      const roundId = wish.awaitedRoundId();
      return roundId === undefined || rounds.has(roundId) ? [] : [roundId];
    });
    const unrecorded = known.flatMap((wish) => {
      const round = wish.unrecordedRound();
      return round && !rounds.of(round.personId, round.courseId) ? [round] : [];
    });
    return this.each(job, [
      ...orphans.map((round) => () => this.closeOrphan(round, trace)),
      ...ended.map(
        (roundId) => (uow: UnitOfWork) => this.settle(roundId, uow, trace),
      ),
      ...unrecorded.map(
        (round) => (uow: UnitOfWork) => this.settleFound(round, uow, trace),
      ),
    ]);
  }

  private async each(job: JobRun, steps: readonly Step[]): Promise<JobReport> {
    const total = { processed: 0, failed: 0 };
    for (const step of steps) {
      let isSilent = false;
      const { processed, failed } = await this.resolve.taskTurns.run(
        COURSE_ROUND_TURN,
        () =>
          job.forEach([step], async (it, uow) => {
            const res = await it(uow);
            isSilent = !res.ok && this.silence.isIn(res.error);
            return isSilent ? ok() : res;
          }),
      );
      // Одному polis не ответил — не ответит и остальным
      if (isSilent) return { ...total, failed: total.failed + 1 };
      total.processed += processed;
      total.failed += failed;
    }
    this.silence.over();
    return total;
  }

  /** Желание могло записаться, пока шаг ждал очереди: смотрим ещё раз. */
  private async closeOrphan(
    round: OpenCourseRound,
    trace: Trace,
  ): Promise<Result<void, DomainError>> {
    const { roundId, personId, courseId } = round;
    const target = { kind: 'course', courseId } as const;
    const mine = await this.resolve.wishes.findAllByUserAndTarget(
      personId,
      target,
    );
    if (new WishSelectionDqs(mine).awaiting(round)) return ok();
    const reason = COURSE_ROUND_CLOSE_REASON.orphan;
    const res = await this.call(
      CloseRoundUcDef,
      { roundId, reason },
      this.caller,
      trace,
    );
    return res.ok ? ok() : res;
  }

  /** Последняя кончившаяся анкета человека на этот курс, не раньше желания. */
  private async settleFound(
    { personId, courseId, since }: UnrecordedRound,
    uow: UnitOfWork,
    trace: Trace,
  ): Promise<Result<void, DomainError>> {
    const ended = await this.call(
      ListRoundsUcDef,
      {
        ...{ app: SCHOOL_APP, askedPersonId: personId, open: false },
        ...{ kind: COURSE_ROUND_OCCASION.kind, keys: [courseId] },
        // Нужны и кончившиеся в тот же миг, а `closedAfter` — строго позже
        ...{ closedAfter: since - 1, limit: 1 },
      },
      this.caller,
      trace,
    );
    if (!ended.ok) return ended;
    const last = ended.value.items[0];
    return last ? this.settle(last.roundId, uow, trace) : ok();
  }

  private async settle(
    roundId: string,
    uow: UnitOfWork,
    trace: Trace,
  ): Promise<Result<void, DomainError>> {
    const round = await this.call(
      GetRoundUcDef,
      { roundId },
      this.caller,
      trace,
    );
    if (!round.ok) return round;
    const outcome = new CourseRoundDqs(round.value).outcome();
    if (!outcome) return ok();
    const settlement = new CourseWishSettlement(this.resolve.wishes);
    return settlement.settle(outcome, this.now(), uow);
  }
}
