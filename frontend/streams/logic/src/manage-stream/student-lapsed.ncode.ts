import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
} from '@o-scl/domain/stream/contract';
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
 * него); была пауза в простое — дни без пауз и её последний день из
 * `getStudentIdle` (К4: при любом статусе записи), отказ — без них. Получателя (только у записи платформы) решает
 * `listAbandonmentRecipients`; ссылка — карточка потока из payload.
 *
 * @see ./student-lapsed.ncode.test.ts
 */
export class StudentLapsedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, studentId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const idle = await read(GetStudentIdleUcDef, { streamId, studentId });
    const pauseLastDay = idle.ok ? idle.value.pauseInIdleLastDay : undefined;
    return ok({
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      ...(!idle.ok || pauseLastDay === undefined
        ? {}
        : { days: idle.value.days, pauseLastDay }),
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamCardScreenDef.at({ streamId: payload.streamId })];
  }
}
