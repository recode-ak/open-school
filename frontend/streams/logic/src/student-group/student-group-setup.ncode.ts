import type { StudentGroupSetupNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudentGroupSetupNotificationDef;

/**
 * Код `studentGroupSetup`: что включить в группе студентов — в payload
 * события проверки, чтений нет. Ссылок нет: настройки группы правят в Telegram.
 */
export class StudentGroupSetupNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    const { problems } = payload;
    return ok({ problems });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [];
  }
}
