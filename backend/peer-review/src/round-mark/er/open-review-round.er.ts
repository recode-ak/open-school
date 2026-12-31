import {
  OpenReviewRoundErDef,
  type PeerReviewModuleDef,
  RoundTerm,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  type StudyEnding,
} from '@o-scl/domain/stream/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { RoundOpening } from '../round-opening';

type Def = typeof OpenReviewRoundErDef;

/**
 * Круг отзывов — сразу, по событию; правило открытия — `RoundOpening`, общее с
 * заданием `openMissedRounds`. Круга не будет — предупреждение в журнал и успех:
 * повтор ничего не изменит.
 *
 * @see ./open-review-round.er.test.ts
 */
export class OpenReviewRoundEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(OpenReviewRoundErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { app, expiryHours, polisOf, roundIdsOf } = this.resolve;
    const ending = this.endingOf(event);
    const res = await new RoundOpening({
      ...{ polisOf, roundIdsOf, term: new RoundTerm(expiryHours) },
      members: (streamId) =>
        this.call(GetStreamMembersUcDef, { streamId }, caller, trace),
      openRound: (input) => this.call(OpenRoundUcDef, input, caller, trace),
    }).open(ending, this.now());
    if (!res.ok) return res;
    if (res.value === 'no_stream' || res.value === 'closed') {
      const text = RoundOpening.NO_ROUND[res.value];
      app.logger.warn(this.def.name, text, StudentFateDqs.keyOf(ending));
    }
    return ok();
  }

  /** Событие тем же видом, что у чтения `listStudyEndings`. */
  private endingOf({ payload }: ReactionEnvelopeOf<Def>): StudyEnding {
    return 'outcome' in payload
      ? { kind: 'completed', ...payload }
      : { kind: 'abandoned', ...payload };
  }
}
