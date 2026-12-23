import {
  RenameUserUcDef,
  type UserAr,
  type UserModuleDef,
} from '@o-scl/domain/user';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { UserDeps } from '../../user.module';
import { OwnUser } from '../own-user';

type Input = ParsedInputOf<typeof RenameUserUcDef>;

type Loaded = { readonly user: UserAr };

/** Смена своего имени: субъект — из вызова, правило имени — схема входа. */
export class RenameUserUc extends UseCaseFromDef<
  typeof RenameUserUcDef,
  UserDeps,
  Loaded,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(RenameUserUcDef, deps, module);
  }

  protected load(_: Input, caller: Caller<Identified>) {
    return OwnUser.of(this.resolve.users, caller);
  }

  protected async execute({ name }: Input, { user }: Loaded, uow: UnitOfWork) {
    user.rename(name, this.now());
    uow.register(user, this.resolve.users);
    return ok(user.view());
  }
}
