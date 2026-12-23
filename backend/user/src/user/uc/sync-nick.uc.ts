import {
  SyncNickUcDef,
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

type Input = ParsedInputOf<typeof SyncNickUcDef>;

type Loaded = { readonly user: UserAr };

/** Синхронизация своего ника из Telegram: субъект — из вызова. */
export class SyncNickUc extends UseCaseFromDef<
  typeof SyncNickUcDef,
  UserDeps,
  Loaded,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(SyncNickUcDef, deps, module);
  }

  protected load(_: Input, caller: Caller<Identified>) {
    return OwnUser.of(this.resolve.users, caller);
  }

  protected async execute({ nick }: Input, { user }: Loaded, uow: UnitOfWork) {
    user.syncNick(nick, this.now());
    uow.register(user, this.resolve.users);
    return ok(user.view());
  }
}
