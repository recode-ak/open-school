import {
  GetUserAccountUcDef,
  type UserAr,
  UserErrors,
  type UserModuleDef,
} from '@o-scl/domain/user/contract';
import { type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { UserDeps } from '../../user.module';

type Input = ParsedInputOf<typeof GetUserAccountUcDef>;

/** Загруженное — контекст ответа и источник `USER_NOT_FOUND`. */
type Loaded = { readonly user: UserAr };

/** Учётная запись по uuid — системе (резолвер `Caller`). */
export class GetUserAccountUc extends UseCaseFromDef<
  typeof GetUserAccountUcDef,
  UserDeps,
  Loaded,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(GetUserAccountUcDef, deps, module);
  }

  protected async load({ uuid }: Input) {
    const user = await this.resolve.users.findById(uuid);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid });
  }

  protected async execute(_: Input, { user }: Loaded) {
    return ok(user.view());
  }
}
