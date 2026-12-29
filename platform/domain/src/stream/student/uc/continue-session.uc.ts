import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { APP_TASK_CALLS } from '../../app-task-calls.const';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';

/**
 * «Продолжаю» — ответ студента на напоминание перед автозакрытием: таймер
 * занятия и отметки напоминаний сбрасываются (`StudentAr.continueSession`).
 * В ответе — таймер занятия, чтобы экран показал, сколько осталось.
 */
export const ContinueSessionUcDef = UseCaseDef.define({
  name: 'continueSession',
  label: 'Продолжить занятие',
  description:
    'Сбрасывает таймер идущего занятия по ответу студента: занятие остаётся открытым.',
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
  output: v.object({
    idleMinutes: F.int('Минут без действий до автозакрытия занятия'),
  }),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StudentErrors.STUDY_CLOSED,
    StudentErrors.SESSION_NOT_OPEN,
  ],
  emits: [StudentEvents.studyResumed],
  calls: [...APP_TASK_CALLS],
});
