import { UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef, UserView } from '../user.ar';
import { UserErrors } from '../user.errors';
import { UserPolicy } from '../user.policy';
import { UserState } from '../user.state';

/**
 * Назначение администратора: право — администратор (`canManageAdmins`). Нет
 * пользователя — отказ раньше права: его ищет `load`.
 */
export const GrantAdminUcDef = UseCaseDef.define({
  name: 'grantAdmin',
  label: 'Назначить администратором',
  description:
    'Делает человека администратором платформы; уже администратор — состояние не меняется.',
  type: 'command',
  aggregate: UserArDef,
  callers: ['user'],
  policy: UserPolicy.rules.canManageAdmins,
  input: v.object({ userId: UserState.entries.uuid }),
  output: UserView,
  errors: [UserErrors.NOT_FOUND],
});
