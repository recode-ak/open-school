import { UserErrors } from '@o-scl/domain/user';
import { type Caller, CoreErrors, type Identified, ok } from 'dmg-core';
import type { UserRepo } from './user.repo';

/**
 * Человек, от чьего имени вызов, — для правок своей записи: читается заново,
 * устаревший снимок раннера на запись не влияет. Система без человека —
 * `UNAUTHORIZED`.
 */
export class OwnUser {
  private constructor() {}

  static async of(users: UserRepo, caller: Caller<Identified>) {
    const uuid = caller.subject()?.uuid;
    if (uuid === undefined) {
      return CoreErrors.UNAUTHORIZED.err({ callerKind: caller.kind });
    }
    const user = await users.findById(uuid);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid });
  }
}
