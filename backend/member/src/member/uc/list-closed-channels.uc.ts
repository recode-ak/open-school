import {
  ListClosedChannelsUcDef,
  type MemberModuleDef,
} from '@o-scl/domain/member';
import { type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { MemberDeps } from '../../member.module';

type Input = ParsedInputOf<typeof ListClosedChannelsUcDef>;

/**
 * Закрытые лички за один запрос к порту (`findByIds`), порядок — как во входе;
 * человек без записи участника просто не попадает в ответ (без ошибки).
 */
export class ListClosedChannelsUc extends UseCaseFromDef<
  typeof ListClosedChannelsUcDef,
  MemberDeps,
  undefined,
  Identified
> {
  constructor(deps: MemberDeps, module: typeof MemberModuleDef) {
    super(ListClosedChannelsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute({ userIds }: Input) {
    const members = await this.resolve.members.findByIds(userIds);
    const closed = new Set(
      members
        .filter((member) => !member.isDirectChannelReachable())
        .map((member) => member.uuid),
    );
    return ok({ userIds: userIds.filter((userId) => closed.has(userId)) });
  }
}
