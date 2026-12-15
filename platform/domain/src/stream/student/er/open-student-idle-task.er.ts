import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Обход сообщил ментору о простое студента — дело «не занимается» в
 * «Моих задачах» ментора потока (громко: «Новое дело»), и снова в срок
 * «Оставить». Конверт — `StudentIdleTasks.idle`.
 */
export const OpenStudentIdleTaskErDef = EventReactionDef.define({
  name: 'openStudentIdleTask',
  label: 'Открыть ментору дело «не занимается»',
  description:
    'Когда студент не занимается 7 дней в идущем потоке (или вышел срок решения «Оставить»), ментору потока открывается задача — связаться со студентом и решить «Оставить».',
  on: [StudentEvents.inactivityReported],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
