import { GetUsersByIdsUcDef, UserErrors } from '@o-scl/domain/user/contract';
import { UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { MemberArDef, MemberView } from '../member.ar';
import { MemberPolicy } from '../member.policy';
import { MemberRoleName, MemberState } from '../member.state';

/**
 * Выдача роли платформы: право — модератор (`canManageRoles`), есть ли
 * такой человек — спрашивает `user` после права. Записи участника нет —
 * заводится; роль уже есть — состояние не меняется.
 */
export const GrantRoleUcDef = UseCaseDef.define({
  name: 'grantRole',
  label: 'Выдать роль платформы',
  description:
    'Выдаёт человеку роль платформы; роль уже есть — состояние не меняется. Нет человека — USER_NOT_FOUND.',
  type: 'command',
  aggregate: MemberArDef,
  callers: ['user'],
  policy: MemberPolicy.rules.canManageRoles,
  calls: [GetUsersByIdsUcDef],
  input: v.object({
    userId: MemberState.entries.uuid,
    role: MemberRoleName,
  }),
  output: MemberView,
  errors: [UserErrors.NOT_FOUND],
});
