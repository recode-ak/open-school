import {
  CampaignFactsDqs,
  NoticeWindowMissedErDef,
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { ok } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Def = typeof NoticeWindowMissedErDef;

/** Виды дел окна отзывов — их истечение и есть закрытие окна для исполнителя. */
const REVIEW_KINDS: readonly string[] = Object.values(PEER_REVIEW_TASK_KINDS);

/**
 * Окно отзывов закрылось сроком: на `task.task.expired` дела окна (вид —
 * `PEER_REVIEW_TASK_KINDS`, окно — `refs.campaignId`) считает, сколько
 * написал исполнитель (`CampaignFactsDqs`), и отдаёт решение
 * `ReviewCampaignAr.noticeMissed`; не всем — окно с событием `windowMissed` в
 * UoW. Чужой вид, окна нет или написано всё — ничего.
 */
export class NoticeWindowMissedEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(NoticeWindowMissedErDef, deps, module);
  }

  protected async react(event: ReactionEnvelopeOf<Def>, uow: UnitOfWork) {
    const { kind, refs, executorId } = event.payload;
    const campaignId = refs.campaignId;
    if (!REVIEW_KINDS.includes(kind) || campaignId === undefined) return ok();
    const { campaigns, reviews } = this.resolve;
    const campaign = await campaigns.findById(campaignId);
    if (campaign === undefined) return ok();
    const at = this.now();
    const mine = await reviews.findByCampaignAndAuthor(campaignId, executorId);
    const written =
      new CampaignFactsDqs(campaign, mine).myFacts(executorId, at)?.progress
        .done ?? 0;
    const noticed = campaign.noticeMissed(executorId, written, at);
    if (!noticed.ok) return noticed;
    if (noticed.value === 'noticed') uow.register(campaign, campaigns);
    return ok();
  }
}
