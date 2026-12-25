import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../../student/student.events';
import { GroupParticipantEvents } from '../group-participant.events';

/**
 * Участник без основания вышел из группы или зачислен на поток (в том числе
 * принята заявка в идущий поток) — задача о нём уходит у всех организаторов.
 */
export const CancelOutsiderTasksErDef = EventReactionDef.define({
  name: 'cancelOutsiderTasks',
  label: 'Снять задачи по участнику без основания',
  description:
    'Когда участник без основания сам вышел из группы студентов или его зачислили на поток (в том числе приняли заявку в идущий поток), задача о нём больше не ждёт: задачи закрываются у всех организаторов с исходом «снято».',
  on: [
    GroupParticipantEvents.outsiderLeft,
    StudentEvents.enrolled,
    StudentEvents.requestApproved,
  ],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
