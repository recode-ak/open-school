import { UserModuleDef } from '@o-scl/domain/user/contract';
import { ModuleDef } from 'dmg-core';
import { MemberArDef } from './member/member.ar';
import { GetMeUcDef } from './member/uc/get-me.uc';
import { GetMemberUcDef } from './member/uc/get-member.uc';
import { GrantRoleUcDef } from './member/uc/grant-role.uc';
import { ListClosedChannelsUcDef } from './member/uc/list-closed-channels.uc';
import { RevokeRoleUcDef } from './member/uc/revoke-role.uc';
import { SetDirectChannelUcDef } from './member/uc/set-direct-channel.uc';
// gen:defs:imports

/**
 * Модуль участника: роли платформы и личка бота (`MemberAr`), репозиторий
 * сборки — `<dbDir>/members/members.json`, и субъект приложения
 * (`OpenSchoolSubject`).
 */
export const MemberModuleDef = ModuleDef.define({
  name: 'member',
  label: 'Участник Open School',
  description:
    'Кто человек в Open School: роли платформы, личка бота и субъект вызова, которого спрашивают права модулей.',
  dependsOn: [
    UserModuleDef,
    // gen:defs:dependsOn
  ],
  aggregates: [
    MemberArDef,
    // gen:defs:aggregates
  ],
  useCases: [
    SetDirectChannelUcDef,
    GrantRoleUcDef,
    RevokeRoleUcDef,
    GetMemberUcDef,
    ListClosedChannelsUcDef,
    GetMeUcDef,
    // gen:defs:useCases
  ],
  reactions: [
    // gen:defs:reactions
  ],
  jobs: [
    // gen:defs:jobs
  ],
});
