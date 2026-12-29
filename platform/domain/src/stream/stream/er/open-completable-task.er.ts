import {
  ListTasksUcDef,
  OpenAppTaskUcDef,
  TaskNoticeEvents,
} from '@o-scl/domain/projects/contract';
import { EventReactionDef } from 'dmg-core';

/** Закрыли последнее, что держало поток, — ментору сразу, а не через час. */
export const OpenCompletableTaskErDef = EventReactionDef.define({
  name: 'openCompletableTask',
  label: 'Открыть ментору задачу «Завершить поток»',
  description:
    'На весть polis «задача закрыта» в полисе идущего потока проверяет, осталось ли что-то: исход есть у каждого, прошёл час и открытых задач нет — открывает ментору «Завершить поток». Раньше часа и пропущенную весть догонит сверка.',
  on: [TaskNoticeEvents.settled],
  touches: [],
  calls: [ListTasksUcDef, OpenAppTaskUcDef],
  emits: [],
});
