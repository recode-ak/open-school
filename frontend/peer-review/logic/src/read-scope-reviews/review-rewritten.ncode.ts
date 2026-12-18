import type { ReviewRewrittenNotificationDef } from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { ReviewAuthorNotice } from './review-author-notice';

type Note = typeof ReviewRewrittenNotificationDef;

/** Код `reviewRewritten`: те же данные и ссылка, что у «нового отзыва». */
export class ReviewRewrittenNotificationCode extends NotificationCode<Note> {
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
