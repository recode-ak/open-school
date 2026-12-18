import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  type LapseRecordedNotificationDef,
  StudentCardScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof LapseRecordedNotificationDef;

/**
 * Код `lapseRecorded`: имя студента, название потока и дни без занятий
 * (`getStudentIdle`, с ним — последний день паузы в простое, если была) —
 * от имени ментора; отказ любого чтения — поля нет,
 * сообщение уходит. Получателя (только у записи платформы) решает
 * `listAbandonmentRecipients`. Ссылка — карточка студента с выбывшими: без
 * них выбывший скрыт, а «Вернуть в поток» — на его карточке.
 *
 * @see ./lapse-recorded.ncode.test.ts
 */
export class LapseRecordedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, studentId, userId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const idle = await read(GetStudentIdleUcDef, { streamId, studentId });
    const studentName = users.ok
      ? users.value.find((user) => user.uuid === userId)?.name
      : undefined;
    return ok({
      ...(studentName === undefined ? {} : { studentName }),
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      ...(idle.ok ? { days: idle.value.days } : {}),
      ...(idle.ok && idle.value.pauseInIdleLastDay !== undefined
        ? { pauseLastDay: idle.value.pauseInIdleLastDay }
        : {}),
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [
      StudentCardScreenDef.at({
        streamId: payload.streamId,
        studentId: payload.studentId,
        showLeft: true,
      }),
    ];
  }
}
