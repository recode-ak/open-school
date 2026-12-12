import type { StudentGroupLeftNotificationDef } from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { StreamStudentCard } from '../shared/stream-student-card';

type Note = typeof StudentGroupLeftNotificationDef;

/**
 * Код `studentGroupLeft`: название потока и имя ушедшего — из общей части
 * ухода (`StreamStudentCard`). Получателя решает `listStreamMentors` по
 * `streamId` события; ссылка — карточка потока из payload.
 */
export class StudentGroupLeftNotificationCode extends NotificationCode<Note> {
  override load({ payload, read }: NotificationLoadContext<Note>) {
    return StreamStudentCard.data(read, payload);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return StreamStudentCard.links(payload);
  }
}
