import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Обход сообщил ментору о простое студента — задача «не занимается» в
 * «Моих задачах» ментора потока (громко: «Новая задача»; тихо, если тот же
 * обход предупредил ментора о записи), и снова в срок «Напомнить позже». Конверт —
 * `StudentIdleTasks.idle`.
 */
export const OpenStudentIdleTaskErDef = EventReactionDef.define({
  name: 'openStudentIdleTask',
  label: 'Открыть ментору задачу «не занимается»',
  description:
    'Когда студент не занимается 7 дней в идущем потоке (была пауза — 2 дня после её конца; или вышел срок решения «Напомнить позже»), ментору потока открывается задача — связаться со студентом и решить «Напомнить позже»; тихо, если тот же обход предупредил ментора о записи «перестал учиться».',
  on: [StudentEvents.inactivityReported],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
