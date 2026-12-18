import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
} from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import {
  PauseTermScreenDef,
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
 * Код `studentKept` («👤 Ментор знает…»): название потока (`getStream`),
 * текущий шаг, прогноз цепочки срока и пауза (`getStudentIdle`) — от имени
 * студента-получателя; отказ любого чтения не отменяет уведомление — полей
 * нет. Даты цепочки — днями школы (зона школы, как у `pauseReported`). Пауза
 * осталась в потоке (`offer` не `none`) — её остаток. Ссылки: «▶️ К учёбе» —
 * шаг занятия текущего шага, без него — «Моя учёба» с записью этого потока;
 * «⏸ Пауза» — экран срока паузы записи, пока пауза осталась.
 *
 * @see ./student-kept.ncode.test.ts
 */
export class StudentKeptNotificationCode extends NotificationCode<Note> {
  /** Зона школы: даты цепочки — днями школы. */
  private readonly zone: LocalZone;

  constructor(schoolTimeZone: string) {
    super();
    this.zone = LocalZone.of(schoolTimeZone);
  }

  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, studentId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const idle = await read(GetStudentIdleUcDef, { streamId, studentId });
    const answer = idle.ok ? idle.value : undefined;
    const next = answer?.next;
    const lapse = answer?.lapse;
    const pause = answer?.pause;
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
      ...(lapse === undefined
        ? {}
        : {
            lapse: {
              warned: lapse.warned,
              warnDay: this.zone.dayOf(lapse.warnAt),
              recordDay: this.zone.dayOf(lapse.recordAt),
            },
          }),
      ...(pause === undefined || pause.offer === 'none'
        ? {}
        : { pause: { leftDays: pause.leftDays } }),
    });
  }

  override links(
    data: NotificationDataOf<Note> | undefined,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { streamId, studentId } = payload;
    const next = data?.next;
    return [
      next === undefined
        ? StudyHubScreenDef.at({ streamId })
        : StudyStepScreenDef.at({ streamId, ...next }),
      ...(data?.pause === undefined
        ? []
        : [PauseTermScreenDef.at({ streamId, studentId })]),
    ];
  }
}
