import { UiModuleDef } from 'dmg-ui';
import { ReadScopeReviewsStoryDef } from './read-scope-reviews/read-scope-reviews.story';
import { ScopeReviewsScreenDef } from './read-scope-reviews/scope-reviews.screen';
import { ReviewGuideScreenDef } from './shared/review-guide.screen';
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
    // gen:screens
  ],
  stories: [
    WriteRoundReviewsStoryDef,
    ReadScopeReviewsStoryDef,
    WriteRoundStoryDef,
    // gen:stories
  ],
  notifications: [
    ReviewsToldNotificationDef,
    RoundLastDayNotificationDef,
    RoundMissedNotificationDef,
    // gen:notifications
  ],
  plugs: [
    RoundEndedTaskPlugDef,
    RoundLeftTaskPlugDef,
    // gen:plugs
  ],
});
