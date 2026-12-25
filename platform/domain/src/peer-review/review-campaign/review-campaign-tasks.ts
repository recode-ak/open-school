import type {
  ReviewTaskItem,
  ReviewTaskWindow,
} from '../peer-review-tasks.types';

/**
 * Конверты задач окна отзывов — одно правило для реакции на «окно открыто» и
 * сверки: ключ — окно (у вернувшегося окна «ушёл» и «завершил» — разные
 * задачи), `refs` — окно, поток и субъект, срок — конец окна (задача уходит
 * из «Моих задач» с окном). «Отзыв о подопечном» исполняет
 * ментор окна, «Отзывы после потока» — субъект (адресат у него есть всегда —
 * ментор).
 */
export class ReviewCampaignTasks {
  private constructor() {}

  /** Задача «Отзыв о подопечном» ментору окна. */
  static mentorReview(opened: ReviewTaskWindow): ReviewTaskItem {
    return ReviewCampaignTasks.item(opened, opened.mentorId);
  }

  /** Задача «Отзывы после потока» субъекту окна. */
  static subjectReviews(opened: ReviewTaskWindow): ReviewTaskItem {
    return ReviewCampaignTasks.item(opened, opened.subjectId);
  }

  private static item(
    { campaignId, scopeId, subjectId, expiresAt }: ReviewTaskWindow,
    executorId: string,
  ): ReviewTaskItem {
    return {
      key: campaignId,
      refs: { campaignId, streamId: scopeId, subjectId },
      executorIds: [executorId],
      expiresAt,
    };
  }
}
