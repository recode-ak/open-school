import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { MemberArDef } from '../member.ar';
import { MemberDirectChannelName } from '../member.state';

/**
 * Личка бота от самого человека (написал боту, заблокировал бота): вызывает
 * раннер от его имени, о другом сказать нельзя — uuid во входе нет, поэтому
 * `allowAll`. Записи участника нет — заводится.
 */
export const SetDirectChannelUcDef = UseCaseDef.define({
  name: 'setDirectChannel',
  label: 'Отметить личный канал',
  description:
    'Записывает, можно ли писать человеку в личку бота: open — написал боту, blocked — заблокировал бота или не открыл новый бот после переезда; тот же признак состояние не меняет.',
  type: 'command',
  aggregate: MemberArDef,
  callers: ['user'],
  policy: allowAll,
  input: v.object({ directChannel: MemberDirectChannelName }),
  output: v.object({}),
  errors: [],
});
