import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People } from '@o-scl/fe-app';
import {
  type OwnReviewWordNotificationDef,
  ScopeReviewsScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof OwnReviewWordNotificationDef;

/**
 * Код «К отзыву дописали своё»: имя и поток — от имени автора; не прочлись — без них.
 *
 * @see ./own-review-word.ncode.test.ts
 */
export class OwnReviewWordNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, personId } = payload;
    const [stream, people] = await Promise.all([
      read(GetStreamUcDef, { streamId }),
      People.readOrNone(read, [personId]),
    ]);
    const name = people.nameOf(personId);
    return ok({
      ...(stream.ok && { streamTitle: stream.value.title }),
      ...(name !== undefined && { name }),
    });
  }

  override links(
    _data: unknown,
    { streamId }: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [ScopeReviewsScreenDef.at({ streamId, page: 0 })];
  }
}
