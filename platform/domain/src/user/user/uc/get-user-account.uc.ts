import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef, UserView } from '../user.ar';
import { UserErrors } from '../user.errors';
import { UserState } from '../user.state';

/**
 * Учётная запись по UUID — только системе: резолвер `Caller` строит из неё
 * субъекта (администратор ли, имя, зона). Субъекта у вызова нет — отдельный системный UC с
 * `allowAll` (caller.md пакета, § 2 п. 3). Людям — `getUser` (публичный вид) и
 * `getMyAccount` (своя запись).
 */
export const GetUserAccountUcDef = UseCaseDef.define({
  name: 'getUserAccount',
  label: 'Учётная запись пользователя',
  description:
    'Учётная запись пользователя по UUID — для системы; нет пользователя — USER_NOT_FOUND.',
  type: 'query',
  aggregate: UserArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ uuid: UserState.entries.uuid }),
  output: UserView,
  errors: [UserErrors.NOT_FOUND],
});
