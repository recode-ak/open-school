import { ok, type Result, type Timestamp } from 'dmg-core';
import { TaskAr } from './task/task.ar';
import type { TaskOpening, TaskOpeningRequest } from './task-opening.types';

/**
 * Открытие задачи исполнителям (DOM-06): у кого открытой задачи этого вида и
 * ключа нет — `TaskAr.create` (момент открытия — `since` задачи, но не
 * позже `at`; не тихо — с событием «задача открыта»; срок задачи — как дан), у
 * кого есть — `refresh` (`refs` и срок, момент открытия прежний, Р-1, без
 * события; в `refreshed` — только изменённые). Повтор исполнителя во входе даёт одну задачу. Вход —
 * открытые задачи этого повода; id новых задач даёт вызывающий.
 */
export class TaskOpeningDcs {
  constructor(private readonly openTasks: readonly TaskAr[]) {}

  /** Новые и обновлённые задачи — их регистрирует вызывающий. */
  apply(
    request: TaskOpeningRequest,
    newId: () => string,
    at: Timestamp,
  ): Result<TaskOpening, never> {
    const { kind, key, refs, expiresAt } = request;
    const openedAt = Math.min(request.since ?? at, at);
    const opened: TaskAr[] = [];
    const refreshed: TaskAr[] = [];
    for (const executorId of new Set(request.executorIds)) {
      const existing = this.openTasks.find(
        (task) => task.executorId === executorId && task.isFor(kind, key),
      );
      if (existing) {
        const res = existing.refresh(refs, expiresAt, at);
        if (!res.ok) return res;
        if (res.value === 'refreshed') refreshed.push(existing);
        continue;
      }
      const created = TaskAr.create(
        {
          uuid: newId(),
          kind,
          key,
          refs,
          executorId,
          announce: !request.quiet,
          expiresAt,
        },
        openedAt,
      );
      if (!created.ok) return created;
      opened.push(created.value);
    }
    return ok({ opened, refreshed });
  }
}
