import {
  MentorReviewTaskPlugDef,
  PeerReviewUiModuleDef,
  ReviewCampaignScreenDef,
  ReviewGuideScreenDef,
  ReviewHubScreenDef,
  ReviewInputScreenDef,
  ReviewReceivedNotificationDef,
  ReviewRewrittenNotificationDef,
  ReviewWindowClosedNotificationDef,
  ScopeReviewsScreenDef,
  SubjectReviewsTaskPlugDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
// gen:imports

/** Реестр кода модуля `peer-review`. */
export const peerReviewCodes = (): CodeLoaders =>
  CodeLoaders.of(PeerReviewUiModuleDef, [
    CodeLoader.screen(
      ReviewHubScreenDef,
      async () =>
        new (
          await import('./write-reviews/review-hub.scode')
        ).ReviewHubScreenCode(),
    ),
    CodeLoader.screen(
      ReviewCampaignScreenDef,
      async () =>
        new (
          await import('./shared/review-campaign.scode')
        ).ReviewCampaignScreenCode(),
    ),
    CodeLoader.screen(
      ReviewInputScreenDef,
      async () =>
        new (
          await import('./shared/review-input.scode')
        ).ReviewInputScreenCode(),
    ),
    CodeLoader.screen(
      ReviewGuideScreenDef,
      async () =>
        new (
          await import('./write-reviews/review-guide.scode')
        ).ReviewGuideScreenCode(),
    ),
    CodeLoader.screen(
      ScopeReviewsScreenDef,
      async () =>
        new (
          await import('./read-scope-reviews/scope-reviews.scode')
        ).ScopeReviewsScreenCode(),
    ),
    CodeLoader.notification(
      ReviewReceivedNotificationDef,
      async () =>
        new (
          await import('./read-scope-reviews/review-received.ncode')
        ).ReviewReceivedNotificationCode(),
    ),
    CodeLoader.plug(
      MentorReviewTaskPlugDef,
      async () =>
        new (
          await import('./write-mentee-review/mentor-review-task.pcode')
        ).MentorReviewTaskPlugCode(),
    ),
    CodeLoader.plug(
      SubjectReviewsTaskPlugDef,
      async () =>
        new (
          await import('./write-fate-reviews/subject-reviews-task.pcode')
        ).SubjectReviewsTaskPlugCode(),
    ),
    CodeLoader.notification(
      ReviewRewrittenNotificationDef,
      async () =>
        new (
          await import('./read-scope-reviews/review-rewritten.ncode')
        ).ReviewRewrittenNotificationCode(),
    ),
    CodeLoader.notification(
      ReviewWindowClosedNotificationDef,
      async () =>
        new (
          await import('./shared/review-window-closed.ncode')
        ).ReviewWindowClosedNotificationCode(),
    ),
    // gen:codes
  ]);
