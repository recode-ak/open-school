import {
  CloseLeftCampaignErDef,
  type PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { ok } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Def = typeof CloseLeftCampaignErDef;

/**
 * Закрытие окна «ушёл» вернувшегося студента: кампании нет (новая запись;
 * событие обогнало создание — окно не откроет и `createStudentCampaign`;
 * состав был недоступен) — успех без записи; закрыто ли уже окно,
 * решает `closeWindow` (идемпотентность — в Ar).
 */
export class CloseLeftCampaignEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CloseLeftCampaignErDef, deps, module);
  }

  protected async react(event: ReactionEnvelopeOf<Def>, uow: UnitOfWork) {
    const { campaigns } = this.resolve;
    const left = await campaigns.findByFate(
      event.payload.streamId,
      event.payload.userId,
      'left',
    );
    if (!left) return ok();

    left.closeWindow(this.now());
    uow.register(left, campaigns);
    return ok();
  }
}
