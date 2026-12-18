import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Ушедший попросился обратно — дело в «Моих задачах» ментора потока
 * (громко: «Новое дело»). Ключ дела — запись ушедшего, `refs` — запись,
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
