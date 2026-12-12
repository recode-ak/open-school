import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  StreamCardScreenDef,
  type StudyStalledNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudyStalledNotificationDef;

/**
 * Код `studyStalled`: дни — из payload события, название потока читается
 * `getStream`; отказ чтения — отказ загрузки. Ссылка — карточка потока из payload.
 */
export class StudyStalledNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    if (!stream.ok) return stream;
    return ok({ days: payload.days, streamTitle: stream.value.title });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamCardScreenDef.at({ streamId: payload.streamId })];
  }
}
