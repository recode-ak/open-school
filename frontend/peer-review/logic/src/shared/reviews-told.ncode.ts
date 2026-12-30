import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People } from '@o-scl/fe-app';
import {
  type ReviewsToldNotificationDef,
  ScopeReviewsScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof ReviewsToldNotificationDef;

/**
 * Код «Нового отзыва»: авторы — из события, имена и поток читаются от имени
 * адресата. Не прочитались — сообщение без них.
 *
 * @see ./reviews-told.ncode.test.ts
 */
export class ReviewsToldNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, authors } = payload;
    const [stream, people] = await Promise.all([
      read(GetStreamUcDef, { streamId }),
      People.readOrNone(
        read,
        authors.map(({ personId }) => personId),
      ),
    ]);
    return ok({
      ...(stream.ok && { streamTitle: stream.value.title }),
      authors: authors.map(({ personId, relation }) => {
        const name = people.nameOf(personId);
        return { ...(name !== undefined && { name }), relation };
      }),
    });
  }

  override links(
    _data: unknown,
    { streamId }: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [ScopeReviewsScreenDef.at({ streamId, page: 0 })];
  }
}
