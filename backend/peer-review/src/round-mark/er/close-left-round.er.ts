import {
  CloseLeftRoundErDef,
  type PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { CloseRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { RoundClosing } from '../round-closing';

type Def = typeof CloseLeftRoundErDef;

/**
 * Закрывает круг «ушёл» вернувшегося; круга нет или он уже кончился — успех.
 * Возврат случился и без polis: молчит он дольше повторов вести — круг закроет
 * задание `closeReturnedRounds`.
 *
 * @see ./close-left-round.er.test.ts
 */
export class CloseLeftRoundEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CloseLeftRoundErDef, deps, module);
  }

  protected async react(
    { payload }: ReactionEnvelopeOf<Def>,
    _uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { streamId: scopeId, userId: subjectId } = payload;
    const key = { scopeId, subjectId, fateKind: 'left' } as const;
    const res = await new RoundClosing((input) =>
      this.call(CloseRoundUcDef, input, caller, trace),
    ).close(this.resolve.roundIdsOf(key).roundId);
    return res.ok ? ok() : res;
  }
}
