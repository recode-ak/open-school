import { GetUsersByIdsUcDef, UserErrors } from '@o-scl/domain/user/contract';
import { UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { MemberArDef, MemberView } from '../member.ar';
import { MemberPolicy } from '../member.policy';
import { MemberRoleName, MemberState } from '../member.state';

/**
 * Снятие роли платформы: право — модератор (`canManageRoles`), есть ли
 * такой человек — спрашивает `user` после права. Роли нет — состояние не
 * меняется, записи участника нет — она и не заводится. Заместителю закрыта
 * (`personal`), как и выдача.
 */
export const RevokeRoleUcDef = UseCaseDef.define({
  name: 'revokeRole',
  label: 'Снять роль платформы',
  description:
    'Снимает у человека роль платформы; роли или записи участника нет — ничего не меняется. Нет человека — USER_NOT_FOUND.',
  type: 'command',
  aggregate: MemberArDef,
  callers: ['user'],
  personal: true,
  policy: MemberPolicy.rules.canManageRoles,
  calls: [GetUsersByIdsUcDef],
  input: v.object({
    userId: MemberState.entries.uuid,
    role: MemberRoleName,
  }),
  output: MemberView,
  errors: [UserErrors.NOT_FOUND],
});
