import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef, UserView } from '../user.ar';
import { UserErrors } from '../user.errors';
import { UserState } from '../user.state';

/**
 * Вся запись по telegramId — только системе: так резолвер `Caller` узнаёт,
 * кто пишет боту. Нет пользователя — `USER_NOT_FOUND` с telegramId.
 */
export const GetUserByTelegramIdUcDef = UseCaseDef.define({
  name: 'getUserByTelegramId',
  label: 'Найти пользователя по Telegram ID',
  description:
    'Вся запись пользователя по telegramId — для системы; нет пользователя — USER_NOT_FOUND.',
  type: 'query',
  aggregate: UserArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ telegramId: UserState.entries.telegramId }),
  output: UserView,
  errors: [UserErrors.NOT_FOUND],
});
