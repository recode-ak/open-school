import {
  type GetUsersByIdsUcDef,
  UserErrors,
  UserModuleDef,
} from '@o-scl/domain/user/contract';
import { CoreErrors, type OutputOf, ok } from 'dmg-core';

/**
 * Есть ли человек в ответе `user`: недоступен — «сервис недоступен», кого нет
 * и там, того модуль не знает.
 */
export class KnownPerson {
  private constructor() {}

  static of(
    uuid: string,
    { users, unavailable }: OutputOf<typeof GetUsersByIdsUcDef>,
  ) {
    if (users.some((user) => user.uuid === uuid)) return ok();
    return unavailable.includes(uuid)
      ? CoreErrors.SERVICE_UNAVAILABLE.err({ service: UserModuleDef.name })
      : UserErrors.NOT_FOUND.err({ uuid });
  }
}
