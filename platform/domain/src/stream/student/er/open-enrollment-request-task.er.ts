import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Заявка в идущий поток ждёт решения — задача в «Моих задачах» ментора
 * потока (громко: «Новая задача»). Ключ задачи — запись-заявка, `refs` — заявка,
 * подавший и поток (`EnrollmentRequestTask`).
 */
export const OpenEnrollmentRequestTaskErDef = EventReactionDef.define({
  name: 'openEnrollmentRequestTask',
  label: 'Открыть задачу по заявке в поток',
  description:
    'Когда человек подал заявку в идущий поток, ментору потока открывается задача «заявка ждёт решения».',
  on: [StudentEvents.requested],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
