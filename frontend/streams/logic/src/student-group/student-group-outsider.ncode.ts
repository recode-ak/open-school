import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  GroupOutsidersScreenDef,
  type StudentGroupOutsiderNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudentGroupOutsiderNotificationDef;

/**
 * Код `studentGroupOutsider`: имя и ник вступившего — из профиля, который
 * заводит регистрация гостя; читается от имени получателя. Событие участника
 * группы всегда опознаёт человека, поэтому `userId` обязателен; нет профиля —
 * данных без имени (текст — только факт вступления). Получателей решает
 * `listSchoolOrganizers`; ссылка — список «Участников без основания» без
 * параметров: за уведомлением может прийти сразу несколько.
 */
export class StudentGroupOutsiderNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { userId } = payload;
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    if (!users.ok) return users;
    const user = users.value.find((one) => one.uuid === userId);
    if (user === undefined) return ok({});
    return ok({
      ...(user.nick === undefined ? {} : { nick: user.nick }),
      name: user.name,
    });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [GroupOutsidersScreenDef.at({})];
  }
}
