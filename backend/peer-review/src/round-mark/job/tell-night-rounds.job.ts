import {
  OwnRounds,
  type PeerReviewModuleDef,
  TellNightRoundsJobDef,
} from '@o-scl/domain/peer-review';
import { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import { ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { PolisWalk } from '../polis-walk';
import { RoundMarkTurns } from '../round-mark-turns';
import { RoundTelling } from '../round-telling';

/**
 * Утром говорит о кругах, закрытых ночью. Берёт отметки без «сказано»; среди них
 * и те, где круг ещё открыт, а отметку поставило напоминание, — они ждут конца. Затем
 * — о том, что ночью исправили или дописали: это уже в отметке, polis не нужен.
 *
 * @see ./tell-night-rounds.job.test.ts
 */
export class TellNightRoundsJob extends JobFromDef<
  typeof TellNightRoundsJobDef,
  PeerReviewDeps
> {
  private readonly walk: PolisWalk;

  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(TellNightRoundsJobDef, deps, module);
    this.walk = new PolisWalk(
      deps,
      this.def.name,
      'о кругах, закрытых ночью, скажет один из следующих прогонов',
    );
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const { roundMarks, expiryHours, roundsMovedAt, taskTurns } = this.resolve;
    const turns = new RoundMarkTurns(taskTurns);
    const isDay = () => expiryHours.has(this.now());
    if (!isDay()) return { processed: 0, failed: 0 };
    const telling = new RoundTelling({
      ...{ marks: roundMarks, hours: expiryHours, turns },
      rounds: new OwnRounds(await roundsMovedAt()),
      now: () => this.now(),
      getRound: (input) =>
        this.call(GetRoundUcDef, input, this.caller, job.trace),
    });
    const marks = await roundMarks.findUntold();
    const told = await this.walk.over(job, ok(marks), {
      keyOf: ({ uuid }) => uuid,
      // Прогон бывает долгим: настала ночь — и polis спрашивать незачем
      step: async ({ uuid }, uow) =>
        isDay() ? telling.tell(uuid, uow) : ok(false),
    });
    // После «сказано»: о правке — не раньше, чем о самом отзыве
    const flushed = await job.forEach(
      isDay() ? await roundMarks.findWaiting() : [],
      ({ uuid }, uow) =>
        turns.take(uow, async () => {
          // Заново: пока шёл прогон, отзыв могли снять или исправить ещё раз
          const mark = await roundMarks.findById(uuid);
          const res = mark?.flush(this.now());
          if (!mark || !res?.ok || res.value === 'unchanged') return ok();
          uow.register(mark, roundMarks);
          return ok();
        }),
    );
    return {
      processed: told.processed + flushed.processed,
      failed: told.failed + flushed.failed,
    };
  }
}
