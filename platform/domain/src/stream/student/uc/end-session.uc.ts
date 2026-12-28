import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';
import { SessionSummaryVo } from '../student.types';

/**
 * «Закончить занятие»: живое занятие закрывает сам студент. Итог (минуты,
 * шаги) и событие `sessionClosed` даёт `StudentAr.endSession`.
 */
export const EndSessionUcDef = UseCaseDef.define({
  name: 'endSession',
  label: 'Закончить занятие',
  description:
    'Закрывает занятие студента и возвращает его итог: длительность и число отмеченных в нём шагов.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: StudentPolicy.rules.isSelf,
  rules: [StudentRules.rules.noBegun],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
  }),
  output: SessionSummaryVo,
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StudentErrors.STUDY_CLOSED,
    StudentErrors.SESSION_NOT_OPEN,
  ],
  emits: [StudentEvents.sessionClosed],
});
