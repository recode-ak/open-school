import type * as v from 'valibot';
import type { PeerReviewTaskRefs } from './peer-review-tasks.const';

/** `refs` дел окна отзывов: окно, поток и субъект окна. */
export type ReviewTaskRefs = v.InferOutput<
  typeof PeerReviewTaskRefs.mentorReview
>;

/** Конверт дела окна отзывов: ключ — окно, `refs`, исполнитель и срок (конец окна) — вход `openTasks` и дело `syncTasks`. */
export type ReviewTaskItem = {
  readonly key: string;
  readonly refs: ReviewTaskRefs;
  readonly executorIds: string[];
  readonly expiresAt: number;
};

/** Окно отзывов для конверта дел: его дают и payload `created`, и агрегат. */
export type ReviewTaskWindow = {
  readonly campaignId: string;
  readonly scopeId: string;
  readonly subjectId: string;
  readonly mentorId: string;
  /** Конец окна — срок дел. */
  readonly expiresAt: number;
};
