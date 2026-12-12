import {
  type EnrollmentRequestedNotificationDef,
  EnrollmentRequestScreenDef,
} from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { StreamStudentCard } from '../shared/stream-student-card';

type Note = typeof EnrollmentRequestedNotificationDef;

/**
 * Код `enrollmentRequested`: имя подавшего и название потока читаются от
 * имени ментора (общая часть `StreamStudentCard`); профиля нет — данных без
 * имени. Получателей решает `listStreamMentors`; ссылка — экран заявки: поток
 * и запись-заявка из payload. «Принять» — действие манифеста, шагов кода у
 * него нет.
 */
export class EnrollmentRequestedNotificationCode extends NotificationCode<Note> {
  override load({ payload, read }: NotificationLoadContext<Note>) {
    return StreamStudentCard.data(read, payload);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { streamId, studentId } = payload;
    return [EnrollmentRequestScreenDef.at({ streamId, studentId })];
  }
}
