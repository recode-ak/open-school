import { GetUsersByIdsUcDef, type UserModuleDef } from '@o-scl/domain/user';
import { type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { UserDeps } from '../../user.module';

type Input = ParsedInputOf<typeof GetUsersByIdsUcDef>;

/** Порядок входа, без повторов; неизвестные пропускаются. */
export class GetUsersByIdsUc extends UseCaseFromDef<
  typeof GetUsersByIdsUcDef,
  UserDeps,
  undefined,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(GetUsersByIdsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute({ userIds }: Input) {
    const unique = [...new Set(userIds)];
    const found = await this.resolve.users.findByIds(unique);
    const views = new Map(found.map((user) => [user.uuid, user.view()]));
    return ok({
      users: unique.flatMap((uuid) => views.get(uuid) ?? []),
      unavailable: [],
    });
  }
}
