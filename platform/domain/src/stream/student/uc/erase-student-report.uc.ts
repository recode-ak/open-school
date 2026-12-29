import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentPolicy } from '../student.policy';

/**
 * Просьба студента стереть запись о своём дне в polis. Здесь только отметка:
 * стирает задание — polis принимает это от приложения без человека.
 */
export const EraseStudentReportUcDef = UseCaseDef.define({
  name: 'eraseStudentReport',
  label: 'Стереть запись о своём дне в polis',
  description:
    'Студент просит стереть запись школы о своём дне в цели учебного проекта. Слова стираются ближайшим прогоном задания; вернуть их нельзя, день в отчётности остаётся. Повтор просьбы ничего не меняет.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: StudentPolicy.rules.canManageReports,
  input: v.object({
    studentId: F.uuid('записи студента'),
    goalId: F.uuid('цели учебного проекта в polis'),
    day: F.day('День записи'),
  }),
  output: v.object({}),
  errors: [StudentErrors.NOT_FOUND, StudentErrors.REPORT_NOT_FOUND],
});
