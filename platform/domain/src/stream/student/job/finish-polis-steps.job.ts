import { GetModuleTitleUcDef } from '@o-scl/domain/course/contract';
import { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import { ListAppTasksUcDef } from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { StreamArDef } from '../../stream/stream.ar';
import { StreamEvents } from '../../stream/stream.events';
import { STREAM_POLIS_CALLS } from '../../stream/stream-polis.const';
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
    'При старте и раз в 30 секунд берёт потоки, а за ними записи студентов, чьё действие отдано polis и не подтверждено, — не раньше 60 секунд после последнего обращения. Повторяет действие с теми же id: записано — завершает его в школе, polis отказал и сам полис это подтвердил — снимает и сообщает нажавшему, ответ неясен — оставляет до следующего прогона. Висит дольше часа — в журнал одна ошибка на действие.',
  schedule: { kind: 'interval', intervalMs: EVERY_MS, runAtStart: true },
  scans: [StudentArDef, StreamArDef],
  calls: [
    ...new Set([
      ...STUDENT_POLIS_CALLS,
      ...STREAM_POLIS_CALLS.create,
      ...STREAM_POLIS_CALLS.activate,
      ...STREAM_POLIS_CALLS.complete,
    ]),
    GetParticipantsUcDef,
    ListAppTasksUcDef,
    GetModuleTitleUcDef,
  ],
  emits: [
    StreamEvents.created,
    StreamEvents.launched,
    StreamEvents.completed,
    StreamEvents.actionCancelled,
    StudentEvents.actionCancelled,
    StudentEvents.enrolled,
    StudentEvents.requestApproved,
    StudentEvents.reinstated,
    StudentEvents.abandoned,
    StudentEvents.completed,
    StudentEvents.outcomeChanged,
    StudentEvents.nextPreferenceChosen,
    StudentEvents.programFinished,
    StudentEvents.sessionClosed,
    StudentEvents.studyResumed,
  ],
});
