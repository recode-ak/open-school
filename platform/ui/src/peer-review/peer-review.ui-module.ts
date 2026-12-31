import { UiModuleDef } from 'dmg-ui';
import { ReadScopeReviewsStoryDef } from './read-scope-reviews/read-scope-reviews.story';
import { ScopeReviewsScreenDef } from './read-scope-reviews/scope-reviews.screen';
import { ReadWholeReviewStoryDef } from './read-whole-review/read-whole-review.story';
import { WholeReviewScreenDef } from './read-whole-review/whole-review.screen';
import { ReviewOwnWordScreenDef } from './say-own-review-word/review-own-word.screen';
import { SayOwnReviewWordStoryDef } from './say-own-review-word/say-own-review-word.story';
import { OwnReviewWordNotificationDef } from './shared/own-review-word.notification';
import { ReviewGuideScreenDef } from './shared/review-guide.screen';
import { ReviewRevisedNotificationDef } from './shared/review-revised.notification';
import { ReviewRoundScreenDef } from './shared/review-round.screen';
import { ReviewWordsScreenDef } from './shared/review-words.screen';
import { ReviewsToldNotificationDef } from './shared/reviews-told.notification';
import { RoundLastDayNotificationDef } from './shared/round-last-day.notification';
import { RoundMissedNotificationDef } from './shared/round-missed.notification';
import { RoundEndedTaskPlugDef } from './write-round/round-ended-task.plug';
import { RoundLeftTaskPlugDef } from './write-round/round-left-task.plug';
import { WriteRoundStoryDef } from './write-round/write-round.story';
import { ReviewRoundsScreenDef } from './write-round-reviews/review-rounds.screen';
import { WriteRoundReviewsStoryDef } from './write-round-reviews/write-round-reviews.story';
// gen:imports

/** UI-модуль `peer-review`: его экраны, сторис и уведомления. */
export const PeerReviewUiModuleDef = UiModuleDef.define({
  name: 'peer-review',
  label: 'Отзывы',
  description:
    'Отзывы студентов и менторов: написание и чтение отзывов, задачи отзывов в «На мне».',
  screens: [
    ReviewRoundsScreenDef,
    ReviewRoundScreenDef,
    ReviewWordsScreenDef,
    ReviewGuideScreenDef,
    ScopeReviewsScreenDef,
    WholeReviewScreenDef,
    ReviewOwnWordScreenDef,
    // gen:screens
  ],
  stories: [
    WriteRoundReviewsStoryDef,
    ReadScopeReviewsStoryDef,
    WriteRoundStoryDef,
    ReadWholeReviewStoryDef,
    SayOwnReviewWordStoryDef,
    // gen:stories
  ],
  notifications: [
    ReviewsToldNotificationDef,
    RoundLastDayNotificationDef,
    RoundMissedNotificationDef,
    ReviewRevisedNotificationDef,
    OwnReviewWordNotificationDef,
    // gen:notifications
  ],
  plugs: [
    RoundEndedTaskPlugDef,
    RoundLeftTaskPlugDef,
    // gen:plugs
  ],
});
