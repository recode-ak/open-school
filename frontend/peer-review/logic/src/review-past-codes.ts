import {
  OwnReviewWordNotificationDef,
  ReviewHistoryScreenDef,
  ReviewOwnWordScreenDef,
  ReviewRevisedNotificationDef,
} from '@o-scl/ui';
import { CodeLoader } from 'dmg-ui';

/** Код правки и своего слова: войдёт в `peerReviewCodes` вместе с карточкой. */
export const reviewPastLoaders = () => [
  CodeLoader.screen(
    ReviewHistoryScreenDef,
    async () =>
      new (
        await import('./shared/review-history.scode')
      ).ReviewHistoryScreenCode(),
  ),
  CodeLoader.screen(
    ReviewOwnWordScreenDef,
    async () =>
      new (
        await import('./shared/review-own-word.scode')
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
];
