import { ErrorDef, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Ошибки агрегата `user`. `label` — текст для пользователя; код
 * `USER_NOT_FOUND` совпадает с legacy.
 */
export const UserErrors = ErrorDef.define('USER', {
  NOT_FOUND: {
    kind: 'not_found',
    label: 'Пользователь не найден',
    description: 'Пользователя с таким идентификатором или telegramId нет.',
    // Ровно один идентификатор: пользователя ищут либо по uuid, либо по telegramId.
    payload: v.union([
      v.strictObject({ uuid: F.uuid('пользователя') }),
      v.strictObject({
        telegramId: F.int('telegramId пользователя'),
      }),
    ]),
  },
});
