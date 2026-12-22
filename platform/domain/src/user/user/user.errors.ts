import { ErrorDef, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Ошибки агрегата `user`. `label` — текст для пользователя; код
 * `USER_NOT_FOUND` совпадает с legacy. Поиск по номеру отказывает своей ошибкой:
 * иначе номер стоял бы в `payload` каждой операции о человеке.
 */
export const UserErrors = ErrorDef.define('USER', {
  NOT_FOUND: {
    kind: 'not_found',
    label: 'Пользователь не найден',
    description: 'Пользователя с таким идентификатором нет.',
    payload: v.object({ uuid: F.uuid('пользователя') }),
  },
  TELEGRAM_NOT_FOUND: {
    kind: 'not_found',
    label: 'Пользователь не найден',
    description:
      'Человека с таким номером Telegram нет: боту он ещё не писал. Для входа это гость.',
    payload: v.object({ telegramId: F.int('telegramId пользователя') }),
  },
});
