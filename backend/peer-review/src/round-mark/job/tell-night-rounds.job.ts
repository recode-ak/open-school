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
import { RoundTelling } from '../round-telling';

/**
 * Утром говорит о кругах, закрытых ночью. Берёт отметки без «сказано»; среди них
 * и те, где круг ещё открыт, а отметку поставило напоминание, — они ждут конца.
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
    const { roundMarks, expiryHours, roundsMovedAt } = this.resolve;
    const isDay = () => expiryHours.has(this.now());
    if (!isDay()) return { processed: 0, failed: 0 };
    const telling = new RoundTelling({
      ...{ marks: roundMarks, hours: expiryHours },
      rounds: new OwnRounds(await roundsMovedAt()),
      now: () => this.now(),
      getRound: (input) =>
        this.call(GetRoundUcDef, input, this.caller, job.trace),
    });
    const marks = await roundMarks.findUntold();
    return this.walk.over(job, ok(marks), {
      keyOf: ({ uuid }) => uuid,
      // Прогон бывает долгим: настала ночь — и polis спрашивать незачем
      step: async ({ uuid }, uow) =>
        isDay() ? telling.tell(uuid, uow) : ok(false),
    });
  }
}
