import {
  GetMyAccountUcDef,
  type UserAr,
  UserErrors,
  type UserModuleDef,
} from '@o-scl/domain/user/contract';
import { type Caller, type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { UserDeps } from '../../user.module';

type Input = ParsedInputOf<typeof GetMyAccountUcDef>;

type Loaded = { readonly user: UserAr };

/** Своя запись: uuid — из субъекта вызова, запись — из хранилища. */
export class GetMyAccountUc extends UseCaseFromDef<
  typeof GetMyAccountUcDef,
  UserDeps,
  Loaded,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(GetMyAccountUcDef, deps, module);
  }

  /** Субъект читается заново: устаревший снимок раннера не попадает в ответ. */
  protected async load(_: Input, caller: Caller<Identified>) {
    const { uuid } = this.subject(caller);
    const user = await this.resolve.users.findById(uuid);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid });
  }

  protected async execute(_: Input, { user }: Loaded) {
    return ok(user.view());
  }
}
