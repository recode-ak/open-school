import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Задача «Пора поставить итог» уходит, когда итог поставлен («решено») или
 * студент ушёл («отменено»). Снятие «ждёт итога» синхронизацией контента
 * события не даёт — такую задачу закрывает сверка.
 */
export const CloseOutcomeDueTaskErDef = EventReactionDef.define({
  name: 'closeOutcomeDueTask',
  label: 'Закрыть задачу «Пора поставить итог»',
  description:
    'Когда ментор поставил итог, задача «Пора поставить итог» закрывается как решённая; когда студент ушёл с учёбы — как отменённая.',
  on: [StudentEvents.completed, StudentEvents.abandoned],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
