import type { ReviewReceivedNotificationDef } from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { ReviewAuthorNotice } from './review-author-notice';

type Note = typeof ReviewReceivedNotificationDef;

/** Код `reviewReceived`: имя автора и кем приходится; ссылка — карточка этого отзыва в отзывах потока. */
export class ReviewReceivedNotificationCode extends NotificationCode<Note> {
  override load({ payload, read }: NotificationLoadContext<Note>) {
    return ReviewAuthorNotice.load(payload, read);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return ReviewAuthorNotice.links(payload);
  }
}
