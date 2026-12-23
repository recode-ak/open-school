import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef, UserView } from '../user.ar';
import { UserErrors } from '../user.errors';
import { UserState } from '../user.state';

/**
 * Учётная запись по telegramId — только системе: так резолвер `Caller` узнаёт,
 * кто пишет боту. Ник — рядом с записью, для сверки с Telegram. Нет
 * пользователя — `USER_TELEGRAM_NOT_FOUND`.
 */
export const GetUserByTelegramIdUcDef = UseCaseDef.define({
  name: 'getUserByTelegramId',
  label: 'Найти пользователя по Telegram ID',
  description:
    'Учётная запись пользователя по telegramId и его ник — для системы; нет пользователя — USER_TELEGRAM_NOT_FOUND.',
  type: 'query',
  aggregate: UserArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ telegramId: UserState.entries.telegramId }),
  output: v.object({
    account: v.pipe(UserView, v.description('Учётная запись пользователя')),
    nick: UserState.entries.nick,
  }),
  errors: [UserErrors.TELEGRAM_NOT_FOUND],
});
