import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ok } from 'dmg-core';
import type { ReadPort } from 'dmg-ui';

/** Чтение, которого хватает коду: только профили. */
type ApplicantRead = ReadPort<{
  readonly reads: readonly [typeof GetUsersByIdsUcDef];
}>;

/**
 * Подавший заявку в группу студентов, каким его видят организаторы: имя и ник
 * из профиля (его заводит регистрация гостя по заявке), читается от имени
 * получателя. Нет профиля — данные пусты; ник есть не всегда. Читает
 * напоминание организаторам о задержке заявки (ветки — его тест).
 */
export class GroupApplicant {
  private constructor() {}

  /** Имя и ник подавшего по `userId`; отказ чтения — как есть. */
  static async load(read: ApplicantRead, userId: string) {
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    if (!users.ok) return users;
    const user = users.value.find((one) => one.uuid === userId);
    if (user === undefined) return ok({});
    return ok({
      ...(user.nick === undefined ? {} : { nick: user.nick }),
      name: user.name,
    });
  }
}
