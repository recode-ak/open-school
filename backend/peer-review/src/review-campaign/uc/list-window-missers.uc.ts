import {
  CampaignFactsDqs,
  ListWindowMissersUcDef,
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
  type ReviewAr,
  type ReviewCampaignAr,
} from '@o-scl/domain/peer-review';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Input = ParsedInputOf<typeof ListWindowMissersUcDef>;

/** Окно задачи и отзывы исполнителя в нём; задача не окна или окна нет — нет. */
type Loaded =
  | {
      readonly campaign: ReviewCampaignAr;
      readonly mine: readonly ReviewAr[];
    }
  | undefined;

/** Виды задач окна отзывов — их истечение и есть закрытие окна для исполнителя. */
const REVIEW_KINDS: readonly string[] = Object.values(PEER_REVIEW_TASK_KINDS);

/**
 * Получатели сообщения о закрытом окне — query уведомления
 * `reviewWindowClosed`: задача вида `PEER_REVIEW_TASK_KINDS`, окно —
 * `refs.campaignId`; сколько написал исполнитель — `CampaignFactsDqs`, кому
 * сообщение — `ReviewCampaignAr.missedBy`. Зовёт система без субъекта;
 * ничего не пишет.
 */
export class ListWindowMissersUc extends UseCaseFromDef<
  typeof ListWindowMissersUcDef,
  PeerReviewDeps,
  Loaded,
  Identified
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(ListWindowMissersUcDef, deps, module);
  }

  protected async load({ kind, refs, executorId }: Input) {
    const campaignId = refs.campaignId;
    if (!REVIEW_KINDS.includes(kind) || campaignId === undefined) {
      return ok(undefined);
    }
    const campaign = await this.resolve.campaigns.findById(campaignId);
    if (campaign === undefined) return ok(undefined);
    const mine = await this.resolve.reviews.findByCampaignAndAuthor(
      campaignId,
      executorId,
    );
    return ok({ campaign, mine });
  }

  protected async execute(
    { executorId }: Input,
    loaded: Loaded,
    __: UnitOfWork,
  ) {
    if (loaded === undefined) return ok([]);
    const { campaign, mine } = loaded;
    const at = this.now();
    const written =
      new CampaignFactsDqs(campaign, mine).myFacts(executorId, at)?.progress
        .done ?? 0;
    return ok(
      campaign.missedBy(executorId, written, at)
        ? [{ userId: executorId }]
        : [],
    );
  }
}
