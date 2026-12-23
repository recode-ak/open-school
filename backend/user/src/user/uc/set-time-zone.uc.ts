import {
  SetTimeZoneUcDef,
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

type Input = ParsedInputOf<typeof SetTimeZoneUcDef>;

type Loaded = { readonly user: UserAr };

/** Смена своей часовой зоны: субъект — из вызова. */
export class SetTimeZoneUc extends UseCaseFromDef<
  typeof SetTimeZoneUcDef,
  UserDeps,
  Loaded,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(SetTimeZoneUcDef, deps, module);
  }

  protected load(_: Input, caller: Caller<Identified>) {
    return OwnUser.of(this.resolve.users, caller);
  }

  protected async execute(
    { timeZone }: Input,
    { user }: Loaded,
    uow: UnitOfWork,
  ) {
    user.setTimeZone(timeZone, this.now());
    uow.register(user, this.resolve.users);
    return ok(user.view());
  }
}
