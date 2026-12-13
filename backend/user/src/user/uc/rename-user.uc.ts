import {
  RenameUserUcDef,
  type UserAr,
  UserErrors,
  type UserModuleDef,
} from '@o-scl/domain/user/contract';
import { type Caller, ok, type ReadonlyAr } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { UserDeps } from '../../user.module';

type Input = ParsedInputOf<typeof RenameUserUcDef>;

type Loaded = { readonly user: UserAr };

/** Смена своего имени: субъект — из вызова, правило имени — схема входа. */
export class RenameUserUc extends UseCaseFromDef<
  typeof RenameUserUcDef,
  UserDeps,
  Loaded,
  ReadonlyAr<UserAr>
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(RenameUserUcDef, deps, module);
  }

  /** Субъект читается заново: устаревший снимок раннера не влияет на запись. */
  protected async load(_: Input, caller: Caller<ReadonlyAr<UserAr>>) {
    const { uuid } = this.subject(caller);
    const user = await this.resolve.users.findById(uuid);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid });
  }

  protected async execute({ name }: Input, { user }: Loaded, uow: UnitOfWork) {
    user.rename(name, this.now());
    uow.register(user, this.resolve.users);
    return ok(user.view());
  }
}
