import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Заявка в идущий поток решена — задача уходит, где бы её ни решили: на
 * карточке задачи или на экране заявки. Других выходов из заявки нет.
 */
export const CloseEnrollmentRequestTaskErDef = EventReactionDef.define({
  name: 'closeEnrollmentRequestTask',
  label: 'Закрыть задачу по заявке в поток',
  description:
    'Когда заявка в идущий поток принята или отклонена, задача по ней закрывается у ментора с исходом «решено».',
  on: [StudentEvents.requestApproved, StudentEvents.requestDeclined],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
