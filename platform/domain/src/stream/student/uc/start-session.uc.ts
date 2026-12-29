import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { APP_TASK_CALLS } from '../../app-task-calls.const';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';
import { ClosedElsewhereVo, PauseEndedVo } from '../student.types';

/**
 * «Начать занятие»: у учащегося (поток запущен) открывает занятие или продолжает идущее
 * (`reused` — это тоже действие, таймер сбрасывается). Истёкшее занятие
 * закрывается по таймеру без события; таймер и отметки напоминаний —
 * `StudentAr.startSession`. Открытое занятие в другом потоке человека закрывает
 * с итогом, как «Закончить» (`SessionSwitchDcs`): открыто не больше одного.
 */
export const StartSessionUcDef = UseCaseDef.define({
  name: 'startSession',
  label: 'Начать занятие',
  description:
    'Открывает занятие студента: шаги отмечаются только внутри занятия, бездействие закрывает его по таймеру; открытое занятие в другом потоке человека закрывает с итогом, как «Закончить». Идущую паузу занятие кончает.',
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
    startedAt: F.timestamp('начала занятия'),
    reused: F.boolean('занятие уже шло — продолжено'),
    closedElsewhere: v.optional(ClosedElsewhereVo),
    pauseEnded: v.optional(PauseEndedVo),
  }),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StudentErrors.STUDY_CLOSED,
    StudentErrors.STREAM_NOT_STARTED,
  ],
  emits: [StudentEvents.sessionClosed, StudentEvents.studyResumed],
  calls: [...APP_TASK_CALLS],
});
