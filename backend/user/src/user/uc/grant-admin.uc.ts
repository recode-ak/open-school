import {
  GrantAdminUcDef,
  type UserAr,
  UserErrors,
  type UserModuleDef,
  type UserSubject,
} from '@o-scl/domain/user/contract';
import { ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { UserDeps } from '../../user.module';

type Input = ParsedInputOf<typeof GrantAdminUcDef>;

/** Загруженное — контекст Policy `canManageAdmins` и операции Ar. */
type Loaded = { readonly user: UserAr };

export class GrantAdminUc extends UseCaseFromDef<
  typeof GrantAdminUcDef,
  UserDeps,
  Loaded,
  UserSubject
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(GrantAdminUcDef, deps, module);
  }

  /** Нет пользователя — `USER_NOT_FOUND` до проверки права. */
  protected async load({ userId }: Input) {
    const user = await this.resolve.users.findById(userId);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid: userId });
  }

  protected async execute(_: Input, { user }: Loaded, uow: UnitOfWork) {
    const changed = user.grantAdmin(this.now());
    if (!changed.ok) return changed;
    uow.register(user, this.resolve.users);
    return ok(user.view());
  }
}
