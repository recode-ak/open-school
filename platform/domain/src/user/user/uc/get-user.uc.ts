import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef, UserPublicView } from '../user.ar';
import { UserErrors } from '../user.errors';
import { UserState } from '../user.state';

/**
 * Профиль пользователя по UUID — для UI и других модулей: открыт всем, поэтому
 * отдаёт только публичный вид. Учётная запись — `getMyAccount` (своя) и
 * `getUserAccount` (системе). Нет пользователя — `USER_NOT_FOUND` из `load`.
 */
export const GetUserUcDef = UseCaseDef.define({
  name: 'getUser',
  label: 'Получить пользователя',
  description:
    'Публичный профиль пользователя по UUID — без номера и ника Telegram, зоны и признака администратора; нет пользователя — USER_NOT_FOUND.',
  type: 'query',
  aggregate: UserArDef,
  callers: ['guest', 'user', 'system'],
  visible: true,
  policy: allowAll,
  input: v.object({ uuid: UserState.entries.uuid }),
  output: UserPublicView,
  errors: [UserErrors.NOT_FOUND],
});
