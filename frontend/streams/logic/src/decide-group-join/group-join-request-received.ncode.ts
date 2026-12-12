import type { GroupJoinRequestReceivedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof GroupJoinRequestReceivedNotificationDef;

/**
 * Код `groupJoinRequestReceived`: подавший узнаёт, что заявка дошла; данных
 * нет, чтений нет, ссылок нет — текст один.
 */
export class GroupJoinRequestReceivedNotificationCode extends NotificationCode<Note> {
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
