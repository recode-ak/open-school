import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ListPersonReportsUcDef } from '../../../reports/contract';
import { StudentReportLineVo } from '../../student-report/student-reports.types';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentPolicy } from '../student.policy';

/**
 * Записи школы о днях студента из «Отчётности» polis — ему самому, чтобы
 * видеть, что о нём записано, и стереть. Читается из polis: копии слов у школы
 * нет.
 */
export const ListStudentReportsUcDef = UseCaseDef.define({
  name: 'listStudentReports',
  label: 'Записи о своих днях в polis',
  description:
    'Что школа записала в polis о днях студента на этом потоке за последний год, свежие сверху: день, учебный проект, слова. Просьба стереть принята — запись отмечена; стёртая остаётся без слов. polis молчит — отказ «сервис недоступен».',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: StudentPolicy.rules.canManageReports,
  calls: [ListPersonReportsUcDef],
  input: v.object({
    studentId: F.uuid('записи студента'),
  }),
  output: v.object({
    records: v.pipe(
      v.array(StudentReportLineVo),
      v.description('Записи о днях студента, свежие сверху'),
    ),
  }),
  errors: [StudentErrors.NOT_FOUND],
});
