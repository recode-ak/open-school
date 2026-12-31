import {
  OwnReviewWordNotificationDef,
  PeerReviewUiModuleDef,
  ReviewGuideScreenDef,
  ReviewHistoryScreenDef,
  ReviewOwnWordScreenDef,
  ReviewRevisedNotificationDef,
  ReviewRevisionScreenDef,
  ReviewRoundScreenDef,
  ReviewRoundsScreenDef,
  ReviewsToldNotificationDef,
  ReviewTakeBackScreenDef,
  ReviewWordsScreenDef,
  RoundEndedTaskPlugDef,
  RoundLastDayNotificationDef,
  RoundLeftTaskPlugDef,
  RoundMissedNotificationDef,
  ScopeReviewsScreenDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
// gen:imports

/** Реестр кода модуля `peer-review`. */
export const peerReviewCodes = (): CodeLoaders =>
  CodeLoaders.of(PeerReviewUiModuleDef, [
    CodeLoader.screen(
      ReviewRoundsScreenDef,
      async () =>
        new (
          await import('./write-round-reviews/review-rounds.scode')
        ).ReviewRoundsScreenCode(),
    ),
    CodeLoader.screen(
      ReviewRoundScreenDef,
      async () =>
        new (
          await import('./shared/review-round.scode')
        ).ReviewRoundScreenCode(),
    ),
    CodeLoader.screen(
      ReviewWordsScreenDef,
      async () =>
        new (
          await import('./shared/review-words.scode')
        ).ReviewWordsScreenCode(),
    ),
    CodeLoader.plug(
      RoundEndedTaskPlugDef,
      async () =>
        new (
          await import('./write-round/round-ended-task.pcode')
        ).RoundEndedTaskPlugCode(),
    ),
    CodeLoader.plug(
      RoundLeftTaskPlugDef,
      async () =>
        new (
          await import('./write-round/round-ended-task.pcode')
        ).RoundEndedTaskPlugCode(),
    ),
    CodeLoader.notification(
      ReviewsToldNotificationDef,
      async () =>
        new (
          await import('./shared/reviews-told.ncode')
        ).ReviewsToldNotificationCode(),
    ),
    CodeLoader.notification(
      RoundLastDayNotificationDef,
      async () =>
        new (
          await import('./shared/round-last-day.ncode')
        ).RoundLastDayNotificationCode(),
    ),
    CodeLoader.notification(
      RoundMissedNotificationDef,
      async () =>
        new (
          await import('./shared/round-missed.ncode')
        ).RoundMissedNotificationCode(),
    ),
    CodeLoader.screen(
      ReviewGuideScreenDef,
      async () =>
        new (
          await import('./shared/review-guide.scode')
        ).ReviewGuideScreenCode(),
    ),
    CodeLoader.screen(
      ScopeReviewsScreenDef,
      async () =>
        new (
          await import('./read-scope-reviews/scope-reviews.scode')
        ).ScopeReviewsScreenCode(),
    ),
    CodeLoader.screen(
      ReviewHistoryScreenDef,
      async () =>
        new (
          await import('./read-review-history/review-history.scode')
        ).ReviewHistoryScreenCode(),
    ),
    CodeLoader.screen(
      ReviewOwnWordScreenDef,
      async () =>
        new (
          await import('./say-own-review-word/review-own-word.scode')
        ).ReviewOwnWordScreenCode(),
    ),
    CodeLoader.notification(
      ReviewRevisedNotificationDef,
      async () =>
        new (
          await import('./shared/review-revised.ncode')
        ).ReviewRevisedNotificationCode(),
    ),
    CodeLoader.notification(
      OwnReviewWordNotificationDef,
      async () =>
        new (
          await import('./shared/own-review-word.ncode')
        ).OwnReviewWordNotificationCode(),
    ),
    CodeLoader.screen(
      ReviewRevisionScreenDef,
      async () =>
        new (
          await import('./shared/review-revision.scode')
        ).ReviewRevisionScreenCode(),
    ),
    CodeLoader.screen(
      ReviewTakeBackScreenDef,
      async () =>
        new (
          await import('./shared/review-take-back.scode')
        ).ReviewTakeBackScreenCode(),
    ),
    // gen:codes
  ]);
