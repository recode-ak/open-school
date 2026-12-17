import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { TaskKind, TaskRefs } from './task.state';

/**
 * События задач. `opened` — от `TaskAr.create` новой задачи, если открытие
 * не тихое: «тихо» решает владелец дела во входе `openTasks`, сверка
 * открывает всегда тихо.
 */
export const TaskEvents = EventDef.define('task.task', {
  opened: {
    label: 'Дело открыто исполнителю',
    description:
      'Исполнителю открыта новая задача по делу владельца: не повтор, не обновление refs, не сверка и не дело о собственном действии. Потребитель — уведомление «Новое дело» UI-модуля tasks.',
    payload: v.object({
      kind: TaskKind,
      key: F.string('Ключ дела у владельца'),
      refs: TaskRefs,
      executorId: F.uuid('исполнителя'),
    }),
  },
});
