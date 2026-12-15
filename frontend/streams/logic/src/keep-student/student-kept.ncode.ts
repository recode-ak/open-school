import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
} from '@o-scl/domain/stream/contract';
import {
  type StudentKeptNotificationDef,
  StudyHubScreenDef,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudentKeptNotificationDef;

/**
 * Код `studentKept`: название потока (`getStream`) и текущий шаг
 * (`getStudentIdle`) — от имени студента-получателя; отказ любого чтения не
 * отменяет уведомление — поля нет. Ссылка «▶️ К учёбе» — шаг занятия
 * текущего шага, без него — «Моя учёба» с записью этого потока.
 *
 * @see ./student-kept.ncode.test.ts
 */
export class StudentKeptNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, studentId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const idle = await read(GetStudentIdleUcDef, { streamId, studentId });
    const next = idle.ok ? idle.value.next : undefined;
    return ok({
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      ...(next === undefined
        ? {}
        : {
            next: {
              projectId: next.projectId,
              lessonId: next.lessonId,
              stepId: next.stepId,
            },
          }),
    });
  }

  override links(
    data: NotificationDataOf<Note> | undefined,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const next = data?.next;
    return [
      next === undefined
        ? StudyHubScreenDef.at({ streamId: payload.streamId })
        : StudyStepScreenDef.at({ streamId: payload.streamId, ...next }),
    ];
  }
}
