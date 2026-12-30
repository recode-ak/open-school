import { OwnReviewWordNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { aboutStream } from './round-texts';

/** «К отзыву дописали своё»: имя не нашлось — без него. */
export const OwnReviewWordView = NotificationPresenter.for(
  OwnReviewWordNotificationDef,
  ({ streamTitle, name }) =>
    `💬 Рядом с твоим отзывом${aboutStream(streamTitle)} дописали своё${name === undefined ? '' : `: ${name}`}.`,
);
