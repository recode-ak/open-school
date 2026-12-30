import { OwnReviewWordView } from './shared/own-review-word.view';
import { ReviewHistoryView } from './shared/review-history.view';
import { ReviewOwnWordView } from './shared/review-own-word.view';
import { ReviewRevisedView } from './shared/review-revised.view';

/** Правка и своё слово в беседе: войдут в `peerReviewChatViews` вместе с карточкой. */
export const reviewPastViews = [
  ReviewHistoryView,
  ReviewOwnWordView,
  ReviewRevisedView,
  OwnReviewWordView,
] as const;
