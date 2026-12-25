import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Ушедший попросился обратно — задача в «Моих задачах» ментора потока
 * (громко: «Новая задача»). Ключ задачи — запись ушедшего, `refs` — запись,
 * человек и поток (`ReturnRequestTask`).
 */
export const OpenReturnRequestTaskErDef = EventReactionDef.define({
  name: 'openReturnRequestTask',
  label: 'Открыть задачу по просьбе вернуться',
  description:
    'Когда ушедший попросился обратно в идущий поток, ментору потока открывается задача «просится обратно».',
  on: [StudentEvents.returnRequested],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
