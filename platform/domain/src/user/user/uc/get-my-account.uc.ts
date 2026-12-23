import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef, UserView } from '../user.ar';
import { UserErrors } from '../user.errors';

/**
 * Своя учётная запись — имя, зона, администратор ли: субъект — сам человек,
 * `allowAll` явно (чужую запись не прочесть по построению: uuid во входе нет).
 * Нет записи — `USER_NOT_FOUND`.
 */
export const GetMyAccountUcDef = UseCaseDef.define({
  name: 'getMyAccount',
  label: 'Моя учётная запись',
  description:
    'Человек читает свою учётную запись: имя, часовую зону, признак администратора — без номера и ника Telegram.',
  type: 'query',
  aggregate: UserArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  input: v.object({}),
  output: UserView,
  errors: [UserErrors.NOT_FOUND],
});
