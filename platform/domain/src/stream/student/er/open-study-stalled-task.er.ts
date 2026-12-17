import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Обход сообщил студенту о простое — дело «Учёба стоит» в его «Моих
 * задачах» (громко: «Новое дело»). Конверт — `StudentIdleTasks.stalled`.
 */
export const OpenStudyStalledTaskErDef = EventReactionDef.define({
  name: 'openStudyStalledTask',
  label: 'Открыть студенту дело «Учёба стоит»',
  description:
    'Когда студент не занимается 5 дней в идущем потоке, ему открывается задача «Учёба стоит» — вернуться к учёбе или покинуть её.',
  on: [StudentEvents.inactivityWarning],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
