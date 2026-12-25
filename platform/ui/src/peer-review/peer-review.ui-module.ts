import { UiModuleDef } from 'dmg-ui';
import { ReadScopeReviewsStoryDef } from './read-scope-reviews/read-scope-reviews.story';
import { ReviewReceivedNotificationDef } from './read-scope-reviews/review-received.notification';
import { ReviewRewrittenNotificationDef } from './read-scope-reviews/review-rewritten.notification';
import { ScopeReviewsScreenDef } from './read-scope-reviews/scope-reviews.screen';
import { ReviewCampaignScreenDef } from './shared/review-campaign.screen';
import { ReviewInputScreenDef } from './shared/review-input.screen';
import { ReviewWindowClosedNotificationDef } from './shared/review-window-closed.notification';
import { SubjectReviewsTaskPlugDef } from './write-fate-reviews/subject-reviews-task.plug';
import { WriteFateReviewsStoryDef } from './write-fate-reviews/write-fate-reviews.story';
import { MentorReviewTaskPlugDef } from './write-mentee-review/mentor-review-task.plug';
import { WriteMenteeReviewStoryDef } from './write-mentee-review/write-mentee-review.story';
import { ReviewGuideScreenDef } from './write-reviews/review-guide.screen';
import { ReviewHubScreenDef } from './write-reviews/review-hub.screen';
import { WriteReviewsStoryDef } from './write-reviews/write-reviews.story';
// gen:imports

/** UI-модуль `peer-review`: его экраны, сторис и уведомления. */
export const PeerReviewUiModuleDef = UiModuleDef.define({
  name: 'peer-review',
  label: 'Отзывы',
  description:
    'Отзывы студентов и менторов: написание и чтение отзывов, задачи отзывов в «Моих задачах».',
  screens: [
    ReviewHubScreenDef,
    ReviewCampaignScreenDef,
    ReviewInputScreenDef,
    ReviewGuideScreenDef,
    ScopeReviewsScreenDef,
    // gen:screens
  ],
  stories: [
    WriteReviewsStoryDef,
    ReadScopeReviewsStoryDef,
    WriteMenteeReviewStoryDef,
    WriteFateReviewsStoryDef,
    // gen:stories
  ],
  notifications: [
    ReviewReceivedNotificationDef,
    ReviewRewrittenNotificationDef,
    ReviewWindowClosedNotificationDef,
    // gen:notifications
  ],
  plugs: [
    MentorReviewTaskPlugDef,
    SubjectReviewsTaskPlugDef,
    // gen:plugs
  ],
});
