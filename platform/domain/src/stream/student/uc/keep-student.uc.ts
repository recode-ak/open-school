import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { APP_TASK_CALLS } from '../../app-task-calls.const';
import { StreamErrors } from '../../stream/stream.errors';
import { KeepTermVo } from '../../study-term';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';

/**
 * «Напомнить позже» о студенте, который не занимается: решение ментора потока глушит
 * его задачу до срока `remindIn` (начало дня школы через N дней) или, без
 * срока, до нового простоя. Правило «ждёт ли задача» и отказы — `StudentAr.keep`
 * с фактами, как у обхода; срок разбирает `StudyTerm` (схема входа).
 */
export const KeepStudentUcDef = UseCaseDef.define({
  name: 'keepStudent',
  label: 'Напомнить ментору позже',
  description:
    'Ментор потока выбирает, когда ему напомнить о студенте, который не занимается: срок напоминания (1d–8w) или без напоминания до нового простоя; дату записи «перестал учиться» не сдвигает; студенту приходит уведомление, что ментор знает о простое. Отказ, если студент на паузе, снова занимается, не учится, ждёт итога или напоминание уже выбрано.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canKeep,
  visible: true,
  rules: [StudentRules.rules.noBegun],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
    remindIn: v.optional(KeepTermVo),
  }),
  output: v.object({
    until: v.optional(
      F.timestamp('с какого момента напомнить ментору; нет — без срока'),
    ),
  }),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.NOT_STUDYING,
    StudentErrors.AWAITS_OUTCOME,
    StudentErrors.ON_PAUSE,
    StudentErrors.IDLE_RESUMED,
    StudentErrors.ALREADY_KEPT,
  ],
  emits: [StudentEvents.mentorKept],
  calls: [...APP_TASK_CALLS],
});
