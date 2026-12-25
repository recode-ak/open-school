import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Обход сообщил студенту о простое или о конце паузы — задача «Учёба стоит» в
 * его «Моих задачах» (громко: «Новая задача»; конец паузы в обход
 * предупреждения о записи — тихо). Конверт — `StudentIdleTasks.stalled`.
 */
export const OpenStudyStalledTaskErDef = EventReactionDef.define({
  name: 'openStudyStalledTask',
  label: 'Открыть студенту задачу «Учёба стоит»',
  description:
    'Когда студент не занимается 3 дня в идущем потоке или пауза закончилась, а он не вернулся, ему открывается задача «Учёба стоит» — вернуться к учёбе, взять или продлить паузу (пока она осталась в потоке) или покинуть учёбу; тихо, если тот же обход предупредил о записи «перестал учиться».',
  on: [StudentEvents.inactivityWarning, StudentEvents.pauseEnded],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
