import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef } from '../user.ar';

/** Максимум людей в одном запросе — как у `getUsersByIds`. */
const GET_TELEGRAM_NICKS_MAX = 100;

/**
 * Ники Telegram по списку uuid — экранам, где с человеком можно связаться.
 * Спрашивает только зарегистрированный (`callers: ['user']`): гостю ник не
 * виден. Ника нет или человек неизвестен — нет в ответе, без ошибки.
 */
export const GetTelegramNicksUcDef = UseCaseDef.define({
  name: 'getTelegramNicks',
  label: 'Ники Telegram пользователей',
  description:
    'Ники тех из переданных пользователей, у кого они есть, — чтобы написать человеку в Telegram; порядок — как во входе.',
  type: 'query',
  aggregate: UserArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  input: v.object({
    userIds: v.pipe(
      v.array(F.uuid('пользователя')),
      v.maxLength(
        GET_TELEGRAM_NICKS_MAX,
        'Не более 100 пользователей за запрос',
      ),
      v.description('Пользователи, чьи ники нужны'),
    ),
  }),
  output: v.object({
    nicks: v.pipe(
      v.array(
        v.object({
          userId: F.uuid('пользователя'),
          nick: F.string('Ник в Telegram'),
        }),
      ),
      v.description('Ники пользователей, у которых они есть'),
    ),
  }),
  errors: [],
});
