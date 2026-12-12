import { GetGroupRequestLinkUcDef } from '@o-scl/domain/stream/contract';
import {
  type GroupOutsiderExcludedNotificationDef,
  SchoolHubScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof GroupOutsiderExcludedNotificationDef;

/**
 * Код `groupOutsiderExcluded`: слово организатора — из события как есть (режет
 * по лимиту и экранирует транспорт, не код); слова нет — данных без поля.
 * Ссылку «попроситься обратно» читает `getGroupRequestLink` от имени
 * получателя; пусто или отказ чтения — данные без ссылки: уведомление уходит в
 * любом случае. Ссылка на экран — хаб школы.
 */
export class GroupOutsiderExcludedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { note } = payload;
    const link = await read(GetGroupRequestLinkUcDef, {});
    const requestUrl = link.ok ? link.value.requestUrl : undefined;
    return ok({
      ...(note === undefined ? {} : { note }),
      ...(requestUrl === undefined ? {} : { requestUrl }),
    });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [SchoolHubScreenDef.at({})];
  }
}
