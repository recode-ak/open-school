import {
  LeaveCommunityUcDef,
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

type Input = ParsedInputOf<typeof LeaveCommunityUcDef>;

type Loaded = { readonly user: UserAr };

export class LeaveCommunityUc extends UseCaseFromDef<
  typeof LeaveCommunityUcDef,
  UserDeps,
  Loaded,
  UserSubject
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(LeaveCommunityUcDef, deps, module);
  }

  protected async load({ userId }: Input) {
    const user = await this.resolve.users.findById(userId);
    return user ? ok({ user }) : UserErrors.NOT_FOUND.err({ uuid: userId });
  }

  protected async execute(
    { community }: Input,
    { user }: Loaded,
    uow: UnitOfWork,
  ) {
    const left = user.leaveCommunity(community, this.now());
    if (!left.ok) return left;
    uow.register(user, this.resolve.users);
    return ok({});
  }
}
