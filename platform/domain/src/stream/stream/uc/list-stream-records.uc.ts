import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import {
  ListReportsUcDef,
  PolisErrors,
  ProjectErrors,
} from '../../../reports/contract';
import { ReportLineVo } from '../../study-day/stream-records.types';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';
import { StreamPolicy } from '../stream.policy';

/**
 * Записи полиса потока из «Отчётности» polis — ментору, чтобы видеть, что
 * записано о днях, и стереть ошибочное. Читается из polis: копии слов у школы
 * нет.
 */
export const ListStreamRecordsUcDef = UseCaseDef.define({
  name: 'listStreamRecords',
  label: 'Записи потока в polis',
  description:
    'Что записано в полисе потока за последний год, свежие сверху: итоги дней школы, отчёты людей, закрытые поручения и работа с агентами. Отмечено, какие записи ментор может стереть: только итоги дня, записанные школой. polis молчит — отказ «сервис недоступен».',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canManageRecords,
  calls: [ListReportsUcDef],
  input: v.object({
    streamId: F.uuid('потока'),
  }),
  output: v.object({
    title: F.string('Название потока'),
    records: v.pipe(
      v.array(ReportLineVo),
      v.description('Записи полиса потока, свежие сверху'),
    ),
  }),
  errors: [
    StreamErrors.NOT_FOUND,
    PolisErrors.NOT_FOUND,
    ProjectErrors.NOT_FOUND,
  ],
});
