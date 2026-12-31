import { OwnReviewWordNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { streamLine } from './round-texts';

/** «На твой отзыв ответили»: имя не нашлось — без него. */
export const OwnReviewWordView = NotificationPresenter.for(
  OwnReviewWordNotificationDef,
  ({ streamTitle, name }) =>
    `💬 На твой отзыв ответили${name === undefined ? '' : `: ${name}`}.${streamLine(streamTitle)}`,
);
