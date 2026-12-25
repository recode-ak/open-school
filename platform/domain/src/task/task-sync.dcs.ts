import { ok, type Result, type Timestamp } from 'dmg-core';
import type { TaskAr } from './task/task.ar';
import { TaskOpeningDcs } from './task-opening.dcs';
import type {
  TaskSync,
  TaskSyncItem,
  TaskSyncRequest,
} from './task-sync.types';

/**
 * Сверка задач вида (DOM-06): открытые задачи вида у всех исполнителей
 * приводятся к тому, что сейчас ждёт у владельца. Исполнители — у каждого
 * повода свои: лишняя — задача, чьего ключа нет среди поводов или чьего
 * исполнителя нет у её повода. Лишние и дубли закрываются исходом
 * `cancelled`; задачу с наступившим сроком сверка не трогает — её закрывает
 * «истекло» задание сводки (`remindTasks`); недостающие исполнителям задачи открывает `TaskOpeningDcs`
 * (второго правила открытия нет), в том числе с `since` повода, — всегда
 * тихо: сверка чинит пропуск, а не сообщает о новой задаче. Решает Ar
 * (`close`, `refresh`), DCS собирает. Вход — открытые задачи вида; id новых
 * задач даёт вызывающий.
 *
 * @see ./task-sync.dcs.test.ts
 */
export class TaskSyncDcs {
  constructor(private readonly openTasks: readonly TaskAr[]) {}

  /** Новые, обновлённые и закрытые задачи — их регистрирует вызывающий. */
  apply(
    request: TaskSyncRequest,
    newId: () => string,
    at: Timestamp,
  ): Result<TaskSync, never> {
    // Повтор ключа во входе — берётся первый повод (с его исполнителями).
    const items = new Map<string, TaskSyncItem>();
    for (const item of request.items) {
      if (!items.has(item.key)) items.set(item.key, item);
    }
    const ofKind = this.openTasks.filter((t) => t.isOfKind(request.kind));
    const closed: TaskAr[] = [];
    const kept: TaskAr[] = [];
    for (const task of ofKind) {
      // Истёкшую закрывает задание сводки исходом «истекло», не сверка.
      if (task.isExpired(at)) continue;
      const stale = !items.get(task.key)?.executorIds.includes(task.executorId);
      const duplicate = !stale && this.eldestOf(ofKind, task) !== task;
      if (stale || duplicate) {
        const res = task.close('cancelled', at);
        if (!res.ok) return res;
        closed.push(task);
      } else {
        kept.push(task);
      }
    }
    const opened: TaskAr[] = [];
    const refreshed: TaskAr[] = [];
    const opening = new TaskOpeningDcs(kept);
    for (const item of items.values()) {
      const res = opening.apply(
        { ...item, kind: request.kind, quiet: true },
        newId,
        at,
      );
      if (!res.ok) return res;
      opened.push(...res.value.opened);
      refreshed.push(...res.value.refreshed);
    }
    return ok({ opened, refreshed, closed });
  }

  /** Самая давняя из открытых задач того же исполнителя и ключа. */
  private eldestOf(tasks: readonly TaskAr[], task: TaskAr): TaskAr {
    return tasks
      .filter((t) => t.executorId === task.executorId && t.key === task.key)
      .reduce((eldest, t) => (t.isOpenedBefore(eldest) ? t : eldest));
  }
}
