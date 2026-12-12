import {
  type GroupJoinDeclinedNotificationDef,
  SchoolHubScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof GroupJoinDeclinedNotificationDef;

/**
 * Код `groupJoinDeclined`: слово организатора — из события как есть (режет по
 * лимиту и экранирует транспорт, не код); слова нет — данных без поля. Чтений
 * нет. Ссылка — хаб школы: посмотреть школу можно и без группы.
 */
export class GroupJoinDeclinedNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    const { note } = payload;
    return ok(note === undefined ? {} : { note });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [SchoolHubScreenDef.at({})];
  }
}
