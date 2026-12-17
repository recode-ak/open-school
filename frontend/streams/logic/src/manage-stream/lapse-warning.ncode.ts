import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
} from '@o-scl/domain/stream/contract';
import {
  type LapseWarningNotificationDef,
  StreamCardScreenDef,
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

type Note = typeof LapseWarningNotificationDef;

/**
 * Код `lapseWarning`: название потока (`getStream`) и текущий шаг
 * (`getStudentIdle`) — от имени студента-получателя, дни — из payload; отказ
 * любого чтения не отменяет предупреждение — поля нет. Ссылки: «▶️ К учёбе» —
 * шаг занятия текущего шага, без него — «Моя учёба» с записью этого потока;
 * «🚪 Покинуть учёбу» — карточка потока, где уход с подтверждением.
 *
 * @see ./lapse-warning.ncode.test.ts
 */
export class LapseWarningNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, studentId, days } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const idle = await read(GetStudentIdleUcDef, { streamId, studentId });
    const next = idle.ok ? idle.value.next : undefined;
    return ok({
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      days,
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
    const { streamId } = payload;
    const next = data?.next;
    return [
      next === undefined
        ? StudyHubScreenDef.at({ streamId })
        : StudyStepScreenDef.at({ streamId, ...next }),
      StreamCardScreenDef.at({ streamId }),
    ];
  }
}
