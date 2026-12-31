import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People } from '@o-scl/fe-app';
import {
  type ReviewRevisedNotificationDef,
  ScopeReviewsScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof ReviewRevisedNotificationDef;

/**
 * Код «Отзыв изменён»: имя автора и поток — от имени адресата; не прочлись — без них.
 *
 * @see ./review-revised.ncode.test.ts
 */
export class ReviewRevisedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, authorId, relation, isFirst } = payload;
    const [stream, people] = await Promise.all([
      read(GetStreamUcDef, { streamId }),
      People.readOrNone(read, [authorId]),
    ]);
    const name = people.nameOf(authorId);
    return ok({
      ...(stream.ok && { streamTitle: stream.value.title }),
      ...(name !== undefined && { name }),
      relation,
      ...(isFirst && { isFirst }),
    });
  }

  override links(
    _data: unknown,
    { streamId }: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [ScopeReviewsScreenDef.at({ streamId, page: 0 })];
  }
}
