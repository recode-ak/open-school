import {
  CreateReviewUcDef,
  type PeerReviewModuleDef,
  ReviewAr,
  type ReviewCampaignAr,
  ReviewCampaignErrors,
  ReviewCampaignTasks,
  ReviewDraftDqs,
} from '@o-scl/domain/peer-review';
import {
  AppTaskCloser,
  AppTaskDiff,
  CloseAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import { type Caller, err, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

/**
 * Загруженное — контекст Policy (`campaign`) и правил: окно (`campaign`,
 * `at`), адресат (`authorId`, `recipientId`). `existing` — отзыв этой пары,
 * если он уже написан.
 */
type Loaded = {
  readonly campaign: ReviewCampaignAr;
  readonly at: number;
  readonly authorId: string;
  readonly recipientId: string;
  readonly existing: ReviewAr | undefined;
};

type Input = ParsedInputOf<typeof CreateReviewUcDef>;

/**
 * Написать или перезаписать отзыв. Автор — субъект вызова. Право и правила
 * проверяет платформа до `execute`; здесь — первая запись (`create` с
 * направлением из `ReviewDraftDqs`, событие) либо перезапись текста пары.
 * Написано всем — сначала закрыто дело автора в polis: он молчит — отзыва нет.
 * Перезапись дела не меняет и polis не ждёт.
 */
export class CreateReviewUc extends UseCaseFromDef<
  typeof CreateReviewUcDef,
  PeerReviewDeps,
  Loaded,
  Identified
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CreateReviewUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  /** Кампания и отзыв пары; нет кампании — `REVIEW_CAMPAIGN_NOT_FOUND`. */
  protected async load(
    { campaignId, recipientId }: Input,
    caller: Caller<Identified>,
  ) {
    const campaign = await this.resolve.campaigns.findById(campaignId);
    if (!campaign) {
      return err(ReviewCampaignErrors.NOT_FOUND.make({ campaignId }));
    }
    const authorId = this.subject(caller).uuid;
    const existing = await this.resolve.reviews.findByPair(
      campaignId,
      authorId,
      recipientId,
    );
    return ok({
      campaign,
      at: this.now(),
      authorId,
      recipientId,
      existing,
    });
  }

  protected async execute(
    { campaignId, recipientId, text }: Input,
    { campaign, at, authorId, existing }: Loaded,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    let review = existing;
    if (review) {
      const overwritten = review.overwrite(text, at);
      if (!overwritten.ok) return overwritten;
    } else {
      const created = ReviewAr.create(
        {
          uuid: crypto.randomUUID(),
          campaignId,
          scopeId: campaign.scopeId,
          authorId,
          recipientId,
          text,
          ...new ReviewDraftDqs(campaign).of(authorId, recipientId),
        },
        at,
      );
      if (!created.ok) return created;
      review = created.value;
      const finished = await this.finished(campaign, review, at);
      const closed = await new AppTaskCloser({
        close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
        ...{ logger: this.resolve.app.logger, name: this.def.name },
      }).close(finished.closing('done'));
      if (!closed.ok) return closed;
    }
    uow.register(review, this.resolve.reviews);
    return ok({ reviewId: review.uuid, campaignId, recipientId });
  }

  /** Кого окно ждало без этого отзыва и кого ждёт с ним; отзывы — автора. */
  private async finished(
    campaign: ReviewCampaignAr,
    review: ReviewAr,
    at: number,
  ): Promise<AppTaskDiff> {
    const { reviews, polisOf } = this.resolve;
    const mine = await reviews.findByCampaignAndAuthor(
      campaign.uuid,
      review.authorId,
    );
    const rule = new ReviewCampaignTasks(campaign, polisOf(campaign.scopeId));
    return new AppTaskDiff(
      rule.waiting(mine, at),
      rule.waiting([...mine, review], at),
    );
  }
}
