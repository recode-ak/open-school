import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../../student/student.events';

/**
 * Участник без основания зачислен на поток (в том числе принята заявка в идущий
 * поток) — задача о нём уходит у всех организаторов. Остаётся до перевода
 * зачисления на polis: тогда дело закроет само зачисление.
 */
export const CancelOutsiderTasksErDef = EventReactionDef.define({
  name: 'cancelOutsiderTasks',
  label: 'Снять задачи по участнику без основания',
  description:
    'Когда участника без основания зачислили на поток (в том числе приняли заявку в идущий поток), задача о нём больше не ждёт: задачи закрываются у всех организаторов с исходом «снято».',
  on: [StudentEvents.enrolled, StudentEvents.requestApproved],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
