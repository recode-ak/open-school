import type { GroupJoinRequestLingeredNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof GroupJoinRequestLingeredNotificationDef;

/**
 * Код `groupJoinRequestLingered`: подавший узнаёт, что заявка ещё ждёт; данных
 * нет, чтений нет, ссылок нет — текст один.
 */
export class GroupJoinRequestLingeredNotificationCode extends NotificationCode<Note> {
  override async load() {
    return ok({});
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [];
  }
}
