import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Дело «Пора поставить итог» уходит, когда итог поставлен («решено») или
 * студент ушёл («отменено»). Снятие «ждёт итога» синхронизацией контента
 * события не даёт — такое дело закрывает сверка.
 */
export const CloseOutcomeDueTaskErDef = EventReactionDef.define({
  name: 'closeOutcomeDueTask',
  label: 'Закрыть дело «Пора поставить итог»',
  description:
    'Когда ментор поставил итог, дело «Пора поставить итог» закрывается как решённое; когда студент ушёл с учёбы — как отменённое.',
  on: [StudentEvents.completed, StudentEvents.abandoned],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
