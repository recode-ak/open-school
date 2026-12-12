import type { SessionReminderNotificationDef } from '@o-scl/ui';
import { StudyHubScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof SessionReminderNotificationDef;

/**
 * Код `sessionReminder`: минуты до закрытия — из payload события, чтений нет;
 * ссылка — хаб учёбы потока из payload. Текст — вид модуля (`SessionTexts`).
 */
export class SessionReminderNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    return ok({ minutesLeft: payload.minutesLeft });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StudyHubScreenDef.at({ streamId: payload.streamId })];
  }
}
