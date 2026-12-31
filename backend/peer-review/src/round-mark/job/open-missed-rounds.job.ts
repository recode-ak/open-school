import {
  OpenMissedRoundsJobDef,
  type PeerReviewModuleDef,
  RoundTerm,
} from '@o-scl/domain/peer-review';
import { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  ListStudyEndingsUcDef,
} from '@o-scl/domain/stream/contract';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { MissedRounds } from '../missed-rounds';
import { PolisWalk } from '../polis-walk';
import { RoundOpening } from '../round-opening';

/**
 * Открывает круги, которых не открыла реакция. Кого спросить и что помнить —
 * `MissedRounds`, открытие — `RoundOpening`, как у реакции. polis молчит дольше
 * трёх дней после исхода или поток уже завершён — круга не будет: эта потеря
 * принята.
 *
 * @see ./open-missed-rounds.job.test.ts
 */
export class OpenMissedRoundsJob extends JobFromDef<
  typeof OpenMissedRoundsJobDef,
  PeerReviewDeps
> {
  private readonly rounds: MissedRounds;

  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(OpenMissedRoundsJobDef, deps, module);
    const { name } = this.def;
    this.rounds = new MissedRounds(
      new PolisWalk(
        deps,
        name,
        'пропущенные круги отзывов откроет один из следующих прогонов',
      ),
      (key) => deps.app.logger.warn(name, RoundOpening.NO_ROUND.no_stream, key),
    );
  }

  protected run(job: JobRun): Promise<JobReport> {
    const { caller } = this;
    const { trace } = job;
    const { expiryHours, polisOf, roundIdsOf } = this.resolve;
    const opening = new RoundOpening({
      ...{ polisOf, roundIdsOf, term: new RoundTerm(expiryHours) },
      members: (streamId) =>
        this.call(GetStreamMembersUcDef, { streamId }, caller, trace),
      openRound: (input) => this.call(OpenRoundUcDef, input, caller, trace),
    });
    return this.rounds.open(job, this.now(), {
      endings: (since) =>
        this.call(ListStudyEndingsUcDef, { since }, caller, trace),
      open: (ending, at) => opening.open(ending, at),
    });
  }
}
