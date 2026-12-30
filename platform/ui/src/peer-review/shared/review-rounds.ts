import { ReadScopeReviewsStoryDef } from '../read-scope-reviews/read-scope-reviews.story';
import { ScopeReviewsScreenDef } from '../read-scope-reviews/scope-reviews.screen';
import { RoundEndedTaskPlugDef } from '../write-round/round-ended-task.plug';
import { RoundLeftTaskPlugDef } from '../write-round/round-left-task.plug';
import { WriteRoundStoryDef } from '../write-round/write-round.story';
import { ReviewRoundsScreenDef } from '../write-round-reviews/review-rounds.screen';
import { WriteRoundReviewsStoryDef } from '../write-round-reviews/write-round-reviews.story';
import { ReviewGuideScreenDef } from './review-guide.screen';
import { ReviewRoundScreenDef } from './review-round.screen';
import { ReviewWordsScreenDef } from './review-words.screen';
import { ReviewsToldNotificationDef } from './reviews-told.notification';
import { RoundLastDayNotificationDef } from './round-last-day.notification';
import { RoundMissedNotificationDef } from './round-missed.notification';

/**
 * Состав модуля отзывов на круге polis — каким его сделает переключение. В
 * набор пока не входит: там прежний модуль с теми же именами экранов.
 */
export const REVIEW_ROUNDS = {
  screens: [
    ReviewRoundsScreenDef,
    ReviewRoundScreenDef,
    ReviewWordsScreenDef,
    ReviewGuideScreenDef,
    ScopeReviewsScreenDef,
  ],
  stories: [
    ReadScopeReviewsStoryDef,
    WriteRoundReviewsStoryDef,
    WriteRoundStoryDef,
  ],
  notifications: [
    ReviewsToldNotificationDef,
    RoundLastDayNotificationDef,
    RoundMissedNotificationDef,
  ],
  plugs: [RoundEndedTaskPlugDef, RoundLeftTaskPlugDef],
} as const;
