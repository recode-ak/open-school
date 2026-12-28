import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';
import { CompletionResultVo } from '../student.types';
import {
  STUDENT_POLIS_CALLS,
  STUDENT_POLIS_REFUSALS,
} from '../student-polis.const';

/**
 * Завершение шага студентом. Шаги выдаёт и переходы определяет
 * `StepCompletionDcs`; завершать шаг может только сам студент (в legacy
 * не проверялось), и только текущий шаг живой записи. Исход студента при
 * последнем шаге потока не меняется — его указывает ментор
 * (`completeStudent`): событие `programFinished` открывает ему задачу «Пора
 * поставить итог».
 * Шаг кончает урок — его закрывает и polis (`StudyGoalsDcs`): тогда завершение
 * идёт через «начато», как действия участия. Шаг внутри урока polis не касается.
 * `visible`: шаг отмечает человек с карточки шага программы — действие экрана.
 */
export const CompleteStepUcDef = UseCaseDef.define({
  name: 'completeStep',
  label: 'Завершить шаг',
  description:
    'Отмечает шаг выполненным и выдаёт следующий; результат — уровень перехода (шаг, урок, проект, поток).',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: StudentPolicy.rules.isSelf,
  rules: [StudentRules.rules.noBegun],
  calls: [...STUDENT_POLIS_CALLS],
  input: v.object({
    studentId: F.uuid('записи студента'),
    streamId: F.uuid('потока'),
    stepId: F.uuid('шага'),
  }),
  output: CompletionResultVo,
  errors: [
    StudentErrors.POLIS_PENDING,
    StreamErrors.POLIS_PENDING,
    StudentErrors.POLIS_SILENT,
    ...STUDENT_POLIS_REFUSALS,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.STEP_NOT_IN_STREAM,
    StudentErrors.STUDY_CLOSED,
    StudentErrors.SESSION_REQUIRED,
    StudentErrors.STEP_NOT_ISSUED,
    StudentErrors.STEP_NOT_CURRENT,
    StudentErrors.STEP_ALREADY_ISSUED,
  ],
  emits: [
    StudentEvents.programFinished,
    StudentEvents.sessionClosed,
    StudentEvents.studyResumed,
  ],
});
