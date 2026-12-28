import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { Silence } from '@o-scl/fe-app';
import {
  type EnrollmentDeclinedNotificationDef,
  StreamEnrollScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof EnrollmentDeclinedNotificationDef;

/**
 * Код `enrollmentDeclined`: название потока читается от имени студента (сервис
 * молчит — сообщение уходит без него: второго не будет), причина — из события как есть: экранирует и режет по лимиту представление
 * и транспорт, а не код. Ссылка — экран записи этого потока: заявку можно
 * подать снова.
 */
export class EnrollmentDeclinedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, reason } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    return ok({
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      reason,
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { streamId } = payload;
    return [StreamEnrollScreenDef.at({ streamId })];
  }
}
