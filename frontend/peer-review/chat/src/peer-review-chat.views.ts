import { PeerReviewUiModuleDef } from '@o-scl/ui';
import { ChatViews } from 'dmg-ui/chat-ui';
import { ReviewHistoryView } from './read-review-history/review-history.view';
import { ScopeReviewsView } from './read-scope-reviews/scope-reviews.view';
import { ReviewOwnWordView } from './say-own-review-word/review-own-word.view';
import { OwnReviewWordView } from './shared/own-review-word.view';
import { ReviewGuideView } from './shared/review-guide.view';
import { ReviewRevisedView } from './shared/review-revised.view';
import { ReviewRevisionView } from './shared/review-revision.view';
import { ReviewRoundView } from './shared/review-round.view';
import { ReviewTakeBackView } from './shared/review-take-back.view';
import { ReviewWordsView } from './shared/review-words.view';
import { ReviewsToldView } from './shared/reviews-told.view';
import { RoundLastDayView } from './shared/round-last-day.view';
import { RoundMissedView } from './shared/round-missed.view';
import { ReviewRoundsView } from './write-round-reviews/review-rounds.view';
// gen:imports

/** Представления модуля `peer-review` в канале `chat`. */
export const peerReviewChatViews = ChatViews.of(PeerReviewUiModuleDef, [
  ReviewRoundsView,
  ReviewRoundView,
  ReviewWordsView,
  ReviewGuideView,
  ScopeReviewsView,
  ReviewsToldView,
  RoundLastDayView,
  RoundMissedView,
  ReviewHistoryView,
  ReviewOwnWordView,
  ReviewRevisedView,
  OwnReviewWordView,
  ReviewRevisionView,
  ReviewTakeBackView,
  // gen:views
]);
