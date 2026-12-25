import { F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Виды задач модуля отзывов в «Моих задачах» — `<модуль>.<имя>` (вход
 * `openTasks`/`closeTasks`; часть модуля — `peer-review`: вид задачи
 * без заглавных до точки). UI сверяет вид задачи с этим словарём.
 */
export const PEER_REVIEW_TASK_KINDS = {
  /** Окно отзывов открыто: ментору — написать отзыв о подопечном. */
  mentorReview: 'peer-review.mentorReview',
  /** Окно отзывов открыто: субъекту — написать отзывы ментору и соученикам. */
  subjectReviews: 'peer-review.subjectReviews',
} as const;

/** `refs` задачи окна отзывов: окно, поток и субъект окна. */
const CampaignTaskRefs = v.object({
  campaignId: F.uuid('кампании отзывов'),
  streamId: F.uuid('потока — скоупа окна'),
  subjectId: F.uuid('субъекта окна — студента, о чьей учёбе окно'),
});

/**
 * Форма `refs` задачи по виду: какие идентификаторы отзывы кладут в задачу.
 * UI разбирает ими `refs` прежде, чем дочитать карточку у отзывов.
 */
export const PeerReviewTaskRefs = {
  mentorReview: CampaignTaskRefs,
  subjectReviews: CampaignTaskRefs,
} as const;
