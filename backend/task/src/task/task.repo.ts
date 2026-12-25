import type { TaskAr } from '@o-scl/domain/task';
import type { Timestamp } from 'dmg-core';
import type { Repository } from 'dmg-core/app';

/**
 * Порт репозитория задач: принимает и возвращает Ar (API-03). Выборки сужают
 * по ключам записи, признаки «открыта» и «срок наступил» — вопросы `TaskAr.isOpen` и
 * `TaskAr.isExpired` (D-87);
 * порядок не обещают — его задаёт `MyTasksDqs`.
 */
export type TaskRepo = Repository<TaskAr> & {
  /** Задача по UUID. */
  findById(uuid: string): Promise<TaskAr | undefined>;
  /** Открытые задачи повода — вида и ключа — у всех исполнителей. */
  findOpenByKey(kind: string, key: string): Promise<TaskAr[]>;
  /** Открытые задачи вида у всех исполнителей. */
  findOpenByKind(kind: string): Promise<TaskAr[]>;
  /** Открытые задачи исполнителя, любых видов. */
  findOpenByExecutor(executorId: string): Promise<TaskAr[]>;
  /** Все открытые задачи. */
  findOpen(): Promise<TaskAr[]>;
  /** Открытые задачи, чей срок наступил к `at` (`TaskAr.isExpired`). */
  findOpenExpired(at: Timestamp): Promise<TaskAr[]>;
  /** Все задачи исполнителя, и закрытые. */
  findByExecutor(executorId: string): Promise<TaskAr[]>;
  /** Все задачи повода — вида и ключа — у всех исполнителей, и закрытые. */
  findByKey(kind: string, key: string): Promise<TaskAr[]>;
};
