import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Студент прошёл программу — дело «Пора поставить итог» в «Моих задачах»
 * ментора потока (громко: «Новое дело»). Конверт — `OutcomeDueTask`; ждущих
 * без события (выпуск, сбой реакции) заводит сверка тихо.
 */
export const OpenOutcomeDueTaskErDef = EventReactionDef.define({
  name: 'openOutcomeDueTask',
  label: 'Открыть ментору дело «Пора поставить итог»',
  description:
    'Когда студент прошёл программу модуля, ментору потока открывается задача — поставить итог: от него зависит, позовут ли человека на следующий модуль.',
  on: [StudentEvents.programFinished],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
