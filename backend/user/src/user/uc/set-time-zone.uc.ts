import {
  SetTimeZoneUcDef,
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

type Input = ParsedInputOf<typeof SetTimeZoneUcDef>;

type Loaded = { readonly user: UserAr };

/** Смена своей часовой зоны: субъект — из вызова. */
export class SetTimeZoneUc extends UseCaseFromDef<
  typeof SetTimeZoneUcDef,
  UserDeps,
  Loaded,
  ReadonlyAr<UserAr>
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(SetTimeZoneUcDef, deps, module);
  }

  /** Субъект читается заново: устаревший снимок раннера не влияет на запись. */
  protected async load(_: Input, caller: Caller<ReadonlyAr<UserAr>>) {
    const { uuid } = this.subject(caller);
    const user = await this.resolve.users.findById(uuid);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid });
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
