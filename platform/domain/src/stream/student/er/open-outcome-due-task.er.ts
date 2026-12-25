import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Студент прошёл программу — задача «Пора поставить итог» в «Моих задачах»
 * ментора потока (громко: «Новая задача»). Ментор вернул студента, который
 * прошёл программу и ждёт итога, — та же задача сразу, тихо: вернул он сам.
 * Конверт — `OutcomeDueTask`; ждущих без события (выпуск, сбой реакции)
 * заводит сверка тихо.
 */
export const OpenOutcomeDueTaskErDef = EventReactionDef.define({
  name: 'openOutcomeDueTask',
  label: 'Открыть ментору задачу «Пора поставить итог»',
  description:
    'Когда студент прошёл программу модуля, ментору потока открывается задача — поставить итог: от него зависит, позовут ли человека на следующий модуль. Ментор вернул студента, который прошёл программу и ждёт итога, — задача открывается сразу, без сообщения.',
  on: [StudentEvents.programFinished, StudentEvents.reinstated],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
