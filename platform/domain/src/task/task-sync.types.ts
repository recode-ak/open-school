import type { Timestamp } from 'dmg-core';
import type { TaskAr } from './task/task.ar';
import type { TaskRefs } from './task/task.state';

/** Задача, которая сейчас ждёт у владельца: ключ, его идентификаторы, исполнители, момент, с которого она ждёт, и срок. */
export type TaskSyncItem = {
  readonly key: string;
  readonly refs: TaskRefs;
  readonly executorIds: readonly string[];
  readonly since?: Timestamp;
  readonly expiresAt?: Timestamp;
};

/** Вход сверки: вид и все задачи вида, что сейчас ждут, — каждое со своими исполнителями. */
export type TaskSyncRequest = {
  readonly kind: string;
  readonly items: readonly TaskSyncItem[];
};

/** Итог сверки: новые, с обновлёнными `refs` и закрытые задачи. */
export type TaskSync = {
  readonly opened: readonly TaskAr[];
  readonly refreshed: readonly TaskAr[];
  readonly closed: readonly TaskAr[];
};
