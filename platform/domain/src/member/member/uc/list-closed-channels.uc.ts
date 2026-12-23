import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { MemberArDef } from '../member.ar';

/** Максимум людей в одном запросе — как у `getUsersByIds`. */
const LIST_CLOSED_CHANNELS_MAX = 100;

/**
 * У кого из списка личка бота закрыта — экранам, где человеку собираются
 * писать. Спрашивает только зарегистрированный (`callers: ['user']`). Личка
 * открыта, неизвестна или записи нет — нет в ответе, без ошибки.
 */
export const ListClosedChannelsUcDef = UseCaseDef.define({
  name: 'listClosedChannels',
  label: 'У кого закрыта личка бота',
  description:
    'Те из переданных людей, кому бот не может написать в личку; порядок — как во входе.',
  type: 'query',
  aggregate: MemberArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  input: v.object({
    userIds: v.pipe(
      v.array(F.uuid('человека')),
      v.maxLength(LIST_CLOSED_CHANNELS_MAX, 'Не более 100 человек за запрос'),
      v.description('Люди, о чьей личке вопрос'),
    ),
  }),
  output: v.object({
    userIds: v.pipe(
      v.array(F.uuid('человека')),
      v.description('Люди, у которых личка бота закрыта'),
    ),
  }),
  errors: [],
});
