import { OwnReviewWordNotificationDef } from './own-review-word.notification';
import { ReviewHistoryScreenDef } from './review-history.screen';
import { ReviewOwnWordScreenDef } from './review-own-word.screen';
import { ReviewRevisedNotificationDef } from './review-revised.notification';

/**
 * Правка отзыва и своё слово: что добавится к модулю отзывов. В набор пока не
 * входит — ход на эти экраны ставит карточка, а её меняет переключение.
 */
export const REVIEW_PAST = {
  screens: [ReviewHistoryScreenDef, ReviewOwnWordScreenDef],
  notifications: [ReviewRevisedNotificationDef, OwnReviewWordNotificationDef],
} as const;
