import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Задачи простоя уходят, когда больше не ждут: студент вернулся к учёбе,
 * взял или продлил паузу, ушёл, завершил или прошёл программу, ментор решил
 * «Напомнить позже». «Решено» — решение исполнителя задачи, остальное — «отменено».
 */
export const CloseIdleTasksErDef = EventReactionDef.define({
  name: 'closeIdleTasks',
  label: 'Закрыть задачи простоя',
  description:
    'Когда студент вернулся к учёбе, взял или продлил паузу, покинул учёбу или перестал учиться, завершил модуль или прошёл программу, а ментор решил «Напомнить позже», задачи «Учёба стоит» и «не занимается» закрываются: «решено», если решил исполнитель, иначе «отменено».',
  on: [
    StudentEvents.studyResumed,
    StudentEvents.pauseTaken,
    StudentEvents.pauseExtended,
    StudentEvents.abandoned,
    StudentEvents.completed,
    StudentEvents.programFinished,
    StudentEvents.mentorKept,
  ],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
