import { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import { JobDef } from 'dmg-core';
import { StudentArDef } from '../student.ar';
import { StudentEvents } from '../student.events';
import { STUDENT_POLIS_CALLS } from '../student-polis.const';

const EVERY_MS = 30_000;

/**
 * Разбор действий, оборванных на polis: ответа не было, и записалось ли
 * действие, неизвестно. Повторяет его теми же id, моментом и от того же
 * человека — «уже так» значит «сделано» — и дописывает школьную половину.
 */
export const FinishPolisStepsJobDef = JobDef.define({
  name: 'finishPolisSteps',
  label: 'Доделать действия, на которые polis не ответил',
  description:
    'При старте и раз в 30 секунд берёт записи студентов, чьё действие отдано polis и не подтверждено, — не раньше 20 секунд после последнего обращения. Повторяет действие с теми же id: записано — завершает его в школе, polis отказал и участники это подтвердили — снимает, ответ неясен — оставляет до следующего прогона.',
  schedule: { kind: 'interval', intervalMs: EVERY_MS, runAtStart: true },
  scans: [StudentArDef],
  calls: [...STUDENT_POLIS_CALLS, GetParticipantsUcDef],
  emits: [
    StudentEvents.enrolled,
    StudentEvents.requestApproved,
    StudentEvents.reinstated,
    StudentEvents.abandoned,
    StudentEvents.completed,
    StudentEvents.outcomeChanged,
    StudentEvents.nextPreferenceChosen,
  ],
});
