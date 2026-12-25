import type { Timestamp } from 'dmg-core';
import type { TaskAr } from './task/task.ar';
import type { TaskRefs } from './task/task.state';

/** Задача, которую владелец открывает исполнителям (вход `openTasks`). */
export type TaskOpeningRequest = {
  readonly kind: string;
  readonly key: string;
  readonly refs: TaskRefs;
  readonly executorIds: readonly string[];
  /** С какого момента задача ждёт у владельца; новая задача открывается им, но не позже `at`. */
  readonly since?: Timestamp;
  /** Тихо: новые задачи без события «задача открыта» — сверка и задача о собственном действии исполнителя. */
  readonly quiet?: boolean;
  /** До когда задача ждёт (окно отзывов): у новой задачи — в записи, у открытой — обновляется. */
  readonly expiresAt?: Timestamp;
};

/** Итог открытия: новые задачи и открытые, у которых обновлены `refs`. */
export type TaskOpening = {
  readonly opened: readonly TaskAr[];
  readonly refreshed: readonly TaskAr[];
};
