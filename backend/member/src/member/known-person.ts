import {
  type GetUsersByIdsUcDef,
  UserErrors,
} from '@o-scl/domain/user/contract';
import { type OutputOf, ok } from 'dmg-core';

/** Есть ли человек в ответе `user`: кого там нет, того модуль не знает. */
export class KnownPerson {
  private constructor() {}

  static of(uuid: string, { users }: OutputOf<typeof GetUsersByIdsUcDef>) {
    return users.some((user) => user.uuid === uuid)
      ? ok()
      : UserErrors.NOT_FOUND.err({ uuid });
  }
}
