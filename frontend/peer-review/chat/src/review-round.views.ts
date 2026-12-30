import { ScopeReviewsView } from './read-scope-reviews/scope-reviews.view';
import { ReviewGuideView } from './shared/review-guide.view';
import { ReviewRoundView } from './shared/review-round.view';
import { ReviewWordsView } from './shared/review-words.view';
import { ReviewsToldView } from './shared/reviews-told.view';
import { RoundLastDayView } from './shared/round-last-day.view';
import { RoundMissedView } from './shared/round-missed.view';
import { ReviewRoundsView } from './write-round-reviews/review-rounds.view';

/** Отзывы на круге polis в канале `chat`: войдут в `peerReviewChatViews` с переключением. */
export const reviewRoundViews = [
  ReviewRoundsView,
  ReviewRoundView,
  ReviewWordsView,
  ReviewGuideView,
  ScopeReviewsView,
  ReviewsToldView,
  RoundLastDayView,
  RoundMissedView,
] as const;
