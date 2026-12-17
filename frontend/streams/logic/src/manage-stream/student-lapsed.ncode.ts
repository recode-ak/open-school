import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  StreamCardScreenDef,
  type StudentLapsedNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudentLapsedNotificationDef;

/**
 * Код `studentLapsed`: название потока — от имени студента (отказ — без
 * него). Получателя (только у записи платформы) решает
 * `listAbandonmentRecipients`; ссылка — карточка потока из payload.
 *
 * @see ./student-lapsed.ncode.test.ts
 */
export class StudentLapsedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    return ok(stream.ok ? { streamTitle: stream.value.title } : {});
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamCardScreenDef.at({ streamId: payload.streamId })];
  }
}
