import { GetGroupInviteUcDef } from '@o-scl/domain/stream/contract';
import type { GroupJoinApprovedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof GroupJoinApprovedNotificationDef;

/**
 * Код `groupJoinApproved`: ссылку школы на группу читает `getGroupInvite` от
 * имени получателя — отдаст только тому, у кого есть основание (одобренная
 * организатором заявка — основание). Пусто или отказ чтения — данных без
 * ссылки: уведомление «приняли» уходит в любом случае. Ссылка идёт кнопкой
 * «Войти в группу» (действие `joinGroup`, адрес — `inviteUrl`).
 */
export class GroupJoinApprovedNotificationCode extends NotificationCode<Note> {
  override async load({ read }: NotificationLoadContext<Note>) {
    const invite = await read(GetGroupInviteUcDef, {});
    const inviteUrl = invite.ok ? invite.value.inviteUrl : undefined;
    return ok(inviteUrl === undefined ? {} : { inviteUrl });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [];
  }
}
