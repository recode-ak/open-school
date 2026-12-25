import { MemberModuleDef, type MemberSubject } from '@o-scl/domain/member';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import type { MemberRepo } from './member/member.repo';
import { GetMeUc } from './member/uc/get-me.uc';
import { GetMemberUc } from './member/uc/get-member.uc';
import { GrantRoleUc } from './member/uc/grant-role.uc';
import { ListClosedChannelsUc } from './member/uc/list-closed-channels.uc';
import { RevokeRoleUc } from './member/uc/revoke-role.uc';
import { SetDirectChannelUc } from './member/uc/set-direct-channel.uc';
// gen:defs:imports

/** Резолвер модуля: зависимости фреймворка (`ModuleDeps`) + репозитории. */
export type MemberDeps = ModuleDeps & {
  readonly members: MemberRepo;
  // gen:deps
};

/**
 * Карта «Def → класс» модуля member (API-05); субъект — `MemberSubject`: право
 * на роли спрашивает модератора.
 */
export const memberMap = {
  useCases: {
    setDirectChannel: SetDirectChannelUc,
    grantRole: GrantRoleUc,
    revokeRole: RevokeRoleUc,
    getMember: GetMemberUc,
    listClosedChannels: ListClosedChannelsUc,
    getMe: GetMeUc,
    // gen:defs:useCases
  },
  reactions: {
    // gen:defs:reactions
  },
  jobs: {
    // gen:defs:jobs
  },
} satisfies ModuleMap<typeof MemberModuleDef, MemberDeps, MemberSubject>;

/** Модуль member с зависимостями — для сборки приложения. */
export function createMemberModule(deps: MemberDeps) {
  return new ModuleFromDef<typeof MemberModuleDef, MemberDeps, MemberSubject>(
    MemberModuleDef,
    memberMap,
    deps,
  );
}
