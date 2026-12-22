import {
  AddRoleToUserUcDef,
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

type Input = ParsedInputOf<typeof AddRoleToUserUcDef>;

/** Загруженное — контекст Policy `canManageRoles` и операции Ar. */
type Loaded = { readonly user: UserAr };

export class AddRoleToUserUc extends UseCaseFromDef<
  typeof AddRoleToUserUcDef,
  UserDeps,
  Loaded,
  UserSubject
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(AddRoleToUserUcDef, deps, module);
  }

  /** Нет пользователя — `USER_NOT_FOUND` до проверки права (порядок legacy). */
  protected async load({ userId }: Input) {
    const user = await this.resolve.users.findById(userId);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid: userId });
  }

  protected async execute({ role }: Input, { user }: Loaded, uow: UnitOfWork) {
    const added = user.addRole(role, this.now());
    if (!added.ok) return added;
    uow.register(user, this.resolve.users);
    return ok(user.view());
  }
}
