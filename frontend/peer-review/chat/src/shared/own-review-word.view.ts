import { OwnReviewWordNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { aboutStream } from './round-texts';

/** «К отзыву дописали своё»: имя не нашлось — без него. */
export const OwnReviewWordView = NotificationPresenter.for(
  OwnReviewWordNotificationDef,
  ({ streamTitle, name }) =>
    `💬 К твоему отзыву дописали своё${aboutStream(streamTitle)}${name === undefined ? '' : `: ${name}`}.`,
);
