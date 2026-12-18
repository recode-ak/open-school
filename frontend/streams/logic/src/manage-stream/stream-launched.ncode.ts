import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import type { StreamLaunchedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { StreamEntryNotice } from '../shared/stream-entry-notice';

type Note = typeof StreamLaunchedNotificationDef;

/**
 * Код `streamLaunched`: название потока — из `getStream` по `streamId`
 * события, от имени получателя; отказ чтения — отказ уведомления (название
 * обязательно, как у `streamCompleted`). Ссылка — «Моя учёба» с записью этого
 * потока, та же, что у уведомлений о входе (`StreamEntryNotice.links`).
 *
 * @see ./stream-launched.ncode.test.ts
 */
export class StreamLaunchedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    if (!stream.ok) return stream;
    return ok({ streamTitle: stream.value.title });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return StreamEntryNotice.links(payload);
  }
}
