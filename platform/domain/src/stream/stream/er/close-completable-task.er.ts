import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../../student/student.events';
import { StreamEvents } from '../stream.events';

/**
 * Дело «поток можно завершить» уходит: поток завершён — как решённое; в поток
 * подана заявка или студента вернули — как отменённое (снова можно — новое
 * дело откроет реакция `openCompletableTask`).
 */
export const CloseCompletableTaskErDef = EventReactionDef.define({
  name: 'closeCompletableTask',
  label: 'Закрыть дело «поток можно завершить»',
  description:
    'Когда поток завершён — с карточки, из дела или администратором, — дело «можно завершить» у ментора закрывается как решённое; когда в поток подана заявка или студента вернули — как отменённое.',
  on: [
    StudentEvents.requested,
    StudentEvents.reinstated,
    StreamEvents.completed,
  ],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
