import type { StudentLeftNotificationDef } from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { StreamStudentCard } from '../shared/stream-student-card';

type Note = typeof StudentLeftNotificationDef;

/**
 * Код `studentLeft`: название потока и имя ушедшего — из общей части о студенте потока
 * (`StreamStudentCard`), читаются от имени ментора. Получателя и пропуск по
 * причине решает `listAbandonmentRecipients`; ссылка — карточка потока из
 * payload.
 */
export class StudentLeftNotificationCode extends NotificationCode<Note> {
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
