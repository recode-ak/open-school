import {
  GetUsersByIdsUcDef,
  UserErrors,
  UserModuleDef,
  type UserView,
} from '@o-scl/domain/user/contract';
import type { NamedPersonVo, PersonVo } from '@o-scl/ui';
import { CoreErrors, ok, type Result } from 'dmg-core';
import type { PeopleRead, PeopleRefusal } from './people.types';

/**
 * Люди экрана: одно чтение на всех, дальше — вопросы о каждом по uuid.
 * Единственное место, где человек целиком превращается в данные экрана: номер
 * Telegram не отдаёт ни один вопрос, ник — только `contactOf`, его зовут экраны, где
 * с человеком связываются. Неизвестный и недоступный человек — `undefined`:
 * экран открыт, вид «без имени». Кому человек обязателен — `refusalOf`.
 *
 * @see ./people.test.ts
 */
export class People {
  private constructor(
    private readonly byId: ReadonlyMap<string, UserView>,
    private readonly unavailable: ReadonlySet<string>,
  ) {}

  /**
   * Люди — условие экрана: отказ чтения возвращается как есть. Молчащий сервис
   * — не отказ: недоступны все спрошенные.
   */
  static async read(
    read: PeopleRead,
    userIds: readonly string[],
  ): Promise<Result<People, PeopleRefusal>> {
    if (userIds.length === 0) return ok(People.none());
    const found = await read(GetUsersByIdsUcDef, { userIds: [...userIds] });
    if (found.ok) return ok(People.of(found.value));
    return found.error.code === CoreErrors.SERVICE_UNAVAILABLE.code
      ? ok(People.of({ users: [], unavailable: userIds }))
      : found;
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
    return People.of({ users: [], unavailable: [] });
  }

  private static of(answer: {
    readonly users: readonly UserView[];
    readonly unavailable: readonly string[];
  }): People {
    return new People(
      new Map(answer.users.map((user) => [user.uuid, user])),
      new Set(answer.unavailable),
    );
  }

  /**
   * Отказ экрана, где человек и есть экран, а здесь его нет: недоступен — не
   * «нет такого».
   */
  refusalOf(uuid: string) {
    return this.unavailable.has(uuid)
      ? CoreErrors.SERVICE_UNAVAILABLE.make({ service: UserModuleDef.name })
      : UserErrors.NOT_FOUND.make({ uuid });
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
