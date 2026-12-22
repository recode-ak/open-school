import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { UserArDef, UserView } from '../user.ar';
import { UserState } from '../user.state';

/**
 * Регистрация того, кто пишет боту. Зовёт только система: за номер отвечает
 * канал, субъекта у вызова нет — `allowAll`. Номер уже заведён — ответ тот же
 * человек, запись не трогается. Имя и ник — сырые из Telegram: непригодное имя
 * и пустой ник схема пропускает, решает агрегат.
 */
export const RegisterByTelegramUcDef = UseCaseDef.define({
  name: 'registerByTelegram',
  label: 'Зарегистрировать по Telegram',
  description:
    'Человек с этим telegramId: заведён — он же, без изменений; нет — новый с ролью GUEST, именем из Telegram (непригодное или пустое — «Без имени»), необязательным ником и открытым личным каналом бота.',
  type: 'command',
  aggregate: UserArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    telegramId: UserState.entries.telegramId,
    name: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Имя из Telegram как есть; непригодное или пустое — имя по умолчанию',
        ),
      ),
    ),
    nick: v.optional(v.pipe(v.string(), v.description('Ник в Telegram'))),
  }),
  output: UserView,
  errors: [],
});
