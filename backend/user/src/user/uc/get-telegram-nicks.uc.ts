import {
  GetTelegramNicksUcDef,
  type UserModuleDef,
} from '@o-scl/domain/user/contract';
import { type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { UserDeps } from '../../user.module';

type Input = ParsedInputOf<typeof GetTelegramNicksUcDef>;

/**
 * Ники за один запрос к порту (`findByIds`), порядок — как во входе; человек
 * без ника и неизвестный просто не попадают в ответ (без ошибки).
 */
export class GetTelegramNicksUc extends UseCaseFromDef<
  typeof GetTelegramNicksUcDef,
  UserDeps,
  undefined,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(GetTelegramNicksUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute({ userIds }: Input) {
    const users = await this.resolve.users.findByIds(userIds);
    const byUuid = new Map(users.map((user) => [user.uuid, user]));
    const nicks = userIds.flatMap((userId) => {
      const nick = byUuid.get(userId)?.telegram().nick;
      return nick === undefined ? [] : [{ userId, nick }];
    });
    return ok({ nicks });
  }
}
