import {
  StudentCardScreenDef,
  type StudentEnrolledNotificationDef,
} from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { StreamStudentCard } from '../shared/stream-student-card';

type Note = typeof StudentEnrolledNotificationDef;

/**
 * Код `studentEnrolled`: имя студента и название потока читаются от имени
 * ментора (общая часть `StreamStudentCard`: поток по `streamId`, профиль по
 * `userId` из события); профиля нет — данных без имени. Получателей решает
 * `listStreamMentors`; ссылка — «Студенты потока» из payload.
 */
export class StudentEnrolledNotificationCode extends NotificationCode<Note> {
  override load({ payload, read }: NotificationLoadContext<Note>) {
    return StreamStudentCard.data(read, payload);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { streamId } = payload;
    return [StudentCardScreenDef.at({ streamId })];
  }
}
