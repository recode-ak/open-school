import {
  SyncNickUcDef,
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

type Input = ParsedInputOf<typeof SyncNickUcDef>;

type Loaded = { readonly user: UserAr };

/** Синхронизация своего ника из Telegram: субъект — из вызова. */
export class SyncNickUc extends UseCaseFromDef<
  typeof SyncNickUcDef,
  UserDeps,
  Loaded,
  ReadonlyAr<UserAr>
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(SyncNickUcDef, deps, module);
  }

  /** Субъект читается заново: устаревший снимок раннера не влияет на запись. */
  protected async load(_: Input, caller: Caller<ReadonlyAr<UserAr>>) {
    const { uuid } = this.subject(caller);
    const user = await this.resolve.users.findById(uuid);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid });
  }

  protected async execute({ nick }: Input, { user }: Loaded, uow: UnitOfWork) {
    user.syncNick(nick, this.now());
    uow.register(user, this.resolve.users);
    return ok({});
  }
}
