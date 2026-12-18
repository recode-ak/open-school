import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import type { StreamCardScreenDef } from '@o-scl/ui';
import type { LoadContext } from 'dmg-ui';
import type { StreamsSubject } from '../shared/streams-subject';

/**
 * Порог входа `getUsersByIds` — 100 id
 * (`platform/domain/src/user/user/uc/get-users-by-ids.uc.ts`, константа в
 * контракт не вынесена).
 */
const BATCH = 100;

type Read = LoadContext<typeof StreamCardScreenDef, StreamsSubject>['read'];

/**
 * Словарь «студент → имя» карточки потока (решение П-3 Ф2): `getUsersByIds`
 * пачками по 100 id. Отказ пачки — у её студентов имени нет (причина «Поток
 * пока не завершить» уйдёт в число по правилу «имя есть не у всех»); профиля
 * нет — строки нет.
 *
 * @see ./stream-card.scode.test.ts
 */
export class MemberNames {
  private constructor() {}

  static async read(
    read: Read,
    userIds: readonly string[],
  ): Promise<{ userId: string; name: string }[]> {
    const names: { userId: string; name: string }[] = [];
    for (let from = 0; from < userIds.length; from += BATCH) {
      const users = await read(GetUsersByIdsUcDef, {
        userIds: userIds.slice(from, from + BATCH),
      });
      if (!users.ok) continue;
      for (const user of users.value) {
        names.push({ userId: user.uuid, name: user.name });
      }
    }
    return names;
  }
}
