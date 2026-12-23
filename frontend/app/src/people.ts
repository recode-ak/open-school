import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import type { NamedPersonVo, PersonVo } from '@o-scl/ui';
import { ok, type Result } from 'dmg-core';
import type { PeopleRead, PeopleRefusal } from './people.types';

/**
 * Люди экрана: одно чтение на всех, дальше — вопросы о каждом по uuid.
 * Единственное место, где человек целиком превращается в данные экрана: номер
 * Telegram не отдаёт ни один вопрос, ник — только `contactOf`, его зовут экраны, где
 * с человеком связываются. Неизвестный человек — `undefined`.
 *
 * @see ./people.test.ts
 */
export class People {
  private constructor(private readonly byId: ReadonlyMap<string, UserView>) {}

  /** Люди — условие экрана: отказ чтения возвращается как есть. */
  static async read(
    read: PeopleRead,
    userIds: readonly string[],
  ): Promise<Result<People, PeopleRefusal>> {
    if (userIds.length === 0) return ok(People.none());
    const found = await read(GetUsersByIdsUcDef, { userIds: [...userIds] });
    if (!found.ok) return found;
    return ok(
      new People(new Map(found.value.users.map((user) => [user.uuid, user]))),
    );
  }

  /** Люди — украшение экрана: отказ чтения — никого, экран открыт (ERR-07). */
  static async readOrNone(
    read: PeopleRead,
    userIds: readonly string[],
  ): Promise<People> {
    const people = await People.read(read, userIds);
    return people.ok ? people.value : People.none();
  }

  private static none(): People {
    return new People(new Map());
  }

  nameOf(uuid: string): string | undefined {
    return this.byId.get(uuid)?.name;
  }

  /** Человек, которого только называют: без ника. */
  personOf(uuid: string): NamedPersonVo | undefined {
    const user = this.byId.get(uuid);
    if (user === undefined) return undefined;
    const { name, nameSource } = user;
    return {
      uuid,
      name,
      ...(nameSource === undefined ? {} : { nameSource }),
    };
  }

  /** Человек, с которым связываются: с ником, если он есть. */
  contactOf(uuid: string): PersonVo | undefined {
    const person = this.personOf(uuid);
    const nick = this.byId.get(uuid)?.nick;
    return person === undefined || nick === undefined
      ? person
      : { ...person, nick };
  }

  /** День регистрации. */
  registeredAt(uuid: string): number | undefined {
    return this.byId.get(uuid)?.createdAt;
  }

  /** Пояс человека; не задан — `undefined`. */
  timeZoneOf(uuid: string): string | undefined {
    return this.byId.get(uuid)?.timeZone;
  }
}
