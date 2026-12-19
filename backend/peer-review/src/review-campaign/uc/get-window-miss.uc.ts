import {
  CampaignFactsDqs,
  GetWindowMissUcDef,
  type PeerReviewModuleDef,
  type ReviewCampaignAr,
  ReviewCampaignErrors,
  ReviewCampaignPolicy,
} from '@o-scl/domain/peer-review';
import { type Caller, CoreErrors, err, type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

/** Загруженное — контекст Policy `isWindowAuthor`. */
type Loaded = { readonly campaign: ReviewCampaignAr };

type Input = ParsedInputOf<typeof GetWindowMissUcDef>;

/**
 * Что у автора окна не написано к закрытию — данные сообщения о закрытом
 * окне: написанное — `CampaignFactsDqs`, остальное — `ReviewCampaignAr.missOf`.
 * Автор — субъект вызова; кому не положено — отказ Policy.
 */
export class GetWindowMissUc extends UseCaseFromDef<
  typeof GetWindowMissUcDef,
  PeerReviewDeps,
  Loaded,
  Identified
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(GetWindowMissUcDef, deps, module);
  }

  /** Кампания по `campaignId`; нет — `REVIEW_CAMPAIGN_NOT_FOUND`. */
  protected async load({ campaignId }: Input) {
    const campaign = await this.resolve.campaigns.findById(campaignId);
    if (campaign) return ok({ campaign });
    return err(ReviewCampaignErrors.NOT_FOUND.make({ campaignId }));
  }

  protected async execute(
    { campaignId }: Input,
    { campaign }: Loaded,
    _: unknown,
    caller: Caller<Identified>,
  ) {
    const userId = this.subject(caller).uuid;
    const mine = await this.resolve.reviews.findByCampaignAndAuthor(
      campaignId,
      userId,
    );
    const written =
      new CampaignFactsDqs(campaign, mine).myFacts(userId, this.now())?.progress
        .done ?? 0;
    const miss = campaign.missOf(userId, written);
    // Policy пропускает только автора окна; ветка сужает тип и дублирует отказ.
    if (miss === undefined) {
      return CoreErrors.ACCESS_DENIED.err({
        rule: 'isWindowAuthor',
        denyMessage: ReviewCampaignPolicy.rules.isWindowAuthor.denyMessage,
      });
    }
    return ok(miss);
  }
}
