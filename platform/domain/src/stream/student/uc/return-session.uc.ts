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
 * «Вернуть занятие», закрытое по таймеру, — в окне возврата от автозакрытия
 * (3 часа): перерыв входит в занятие целиком. Границы окна и выбор отказа —
 * `StudentAr.returnSession`. Открытое занятие в другом потоке человека
 * закрывает с итогом, как «Закончить» (`SessionSwitchDcs`).
 */
export const ReturnSessionUcDef = UseCaseDef.define({
  name: 'returnSession',
  label: 'Вернуть занятие',
  description:
    'Снова открывает последнее занятие, закрытое по таймеру, если окно возврата не прошло; открытое занятие в другом потоке человека закрывает с итогом, как «Закончить». Идущую паузу возврат кончает.',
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
    closedElsewhere: v.optional(ClosedElsewhereVo),
    pauseEnded: v.optional(PauseEndedVo),
  }),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StudentErrors.STUDY_CLOSED,
    StudentErrors.NOTHING_TO_RETURN,
    StudentErrors.RETURN_EXPIRED,
    StudentErrors.SESSION_SUPERSEDED,
  ],
  emits: [StudentEvents.sessionClosed, StudentEvents.studyResumed],
  calls: [...APP_TASK_CALLS],
});
