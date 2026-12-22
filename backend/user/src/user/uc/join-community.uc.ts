import {
  JoinCommunityUcDef,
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

type Input = ParsedInputOf<typeof JoinCommunityUcDef>;

type Loaded = { readonly user: UserAr };

export class JoinCommunityUc extends UseCaseFromDef<
  typeof JoinCommunityUcDef,
  UserDeps,
  Loaded,
  UserSubject
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(JoinCommunityUcDef, deps, module);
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
    const joined = user.joinCommunity(community, this.now());
    if (!joined.ok) return joined;
    uow.register(user, this.resolve.users);
    return ok({});
  }
}
