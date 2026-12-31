import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import type { RoundMissedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';

type Note = typeof RoundMissedNotificationDef;

/**
 * Код «Время для отзыва вышло»: по какому потоку; не прочитан — без названия.
 *
 * @see ./round-missed.ncode.test.ts
 */
export class RoundMissedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    return ok({ ...(stream.ok && { streamTitle: stream.value.title }) });
  }
}
