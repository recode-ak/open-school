import type * as v from 'valibot';
import type { PeerReviewTaskRefs } from './peer-review-tasks.const';
import type { CampaignAuthorRole } from './shared/campaign-fields';

/** `refs` задач окна отзывов: окно, поток и субъект окна. */
export type ReviewTaskRefs = v.InferOutput<
  typeof PeerReviewTaskRefs.mentorReview
>;

/** Конверт задачи окна отзывов: ключ — окно, `refs`, исполнитель и срок (конец окна) — вход `openTasks` и задача `syncTasks`. */
export type ReviewTaskItem = {
  readonly key: string;
  readonly refs: ReviewTaskRefs;
  readonly executorIds: string[];
  readonly expiresAt: number;
};

/** Окно отзывов для конверта задач: его дают и payload `created`, и агрегат. */
export type ReviewTaskWindow = {
  readonly campaignId: string;
  readonly scopeId: string;
  readonly subjectId: string;
  readonly mentorId: string;
  /** Конец окна — срок задач. */
  readonly expiresAt: number;
};

/**
 * Что у автора окна с отзывами к его закрытию (`ReviewCampaignAr.missOf`):
 * роль, поток (скоуп) и субъект окна, момент закрытия, написано из скольких.
 */
export type WindowMiss = {
  readonly role: CampaignAuthorRole;
  readonly streamId: string;
  readonly subjectId: string;
  readonly closedAt: number;
  readonly written: number;
  readonly total: number;
};
