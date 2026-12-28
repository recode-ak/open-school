import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef } from '../../stream/stream.ar';
import { StreamErrors } from '../../stream/stream.errors';
import { StreamPolicy } from '../../stream/stream.policy';

/**
 * Просьба ментора стереть итог дня потока в polis. Здесь только отметка:
 * стирает ночное задание — polis принимает это от приложения без человека.
 */
export const EraseStreamRecordUcDef = UseCaseDef.define({
  name: 'eraseStreamRecord',
  label: 'Стереть запись потока в polis',
  description:
    'Ментор потока просит стереть итог дня, записанный школой в полис потока. Слова стираются ближайшим прогоном задания; вернуть их нельзя, день в отчётности остаётся. Повтор просьбы ничего не меняет.',
  type: 'command',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canManageRecords,
  input: v.object({
    streamId: F.uuid('потока'),
    day: F.day('День записи'),
  }),
  output: v.object({}),
  errors: [StreamErrors.NOT_FOUND],
});
