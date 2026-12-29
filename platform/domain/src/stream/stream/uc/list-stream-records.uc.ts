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
 * Итоги потока из «Отчётности» polis — ментору, чтобы видеть, что записано о
 * днях, и стереть ошибочное. Записей о людях здесь нет. Читается из polis: копии слов у школы
 * нет.
 */
export const ListStreamRecordsUcDef = UseCaseDef.define({
  name: 'listStreamRecords',
  label: 'Записи потока в polis',
  description:
    'Итоги потока в polis за последний год, свежие сверху: итоги дней школы и общие записи других приложений. Записей о студентах нет: их видит и стирает сам студент. Отмечено, какие записи ментор может стереть: только итоги дня, записанные школой. polis молчит — отказ «сервис недоступен».',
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
      v.description('Итоги потока, свежие сверху'),
    ),
  }),
  errors: [
    StreamErrors.NOT_FOUND,
    PolisErrors.NOT_FOUND,
    ProjectErrors.NOT_FOUND,
  ],
});
