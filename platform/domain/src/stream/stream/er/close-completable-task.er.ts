import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../../student/student.events';
import { StreamEvents } from '../stream.events';

/**
 * Задача «поток можно завершить» уходит: поток завершён — как решённая; в поток
 * подана заявка, ушедший попросился обратно или студента вернули — как
 * отменённое, если поток больше
 * нельзя завершить (повтор или опоздание события живую задачу не закрывают;
 * снова можно — новая задача откроет реакция `openCompletableTask`).
 */
export const CloseCompletableTaskErDef = EventReactionDef.define({
  name: 'closeCompletableTask',
  label: 'Закрыть задачу «поток можно завершить»',
  description:
    'Когда поток завершён — с карточки, из задачи или модератором, — задача «можно завершить» у ментора закрывается как решённая; когда в поток подана заявка, ушедший попросился обратно или студента вернули и поток больше нельзя завершить — как отменённое.',
  on: [
    StudentEvents.requested,
    StudentEvents.reinstated,
    StudentEvents.returnRequested,
    StreamEvents.completed,
  ],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
