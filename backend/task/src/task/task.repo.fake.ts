import { TaskAr, TaskArDef, type TaskState } from '@o-scl/domain/task';
import type { Timestamp } from 'dmg-core';
import { MemoryRepo } from 'dmg-core/testing';
import type { TaskRepo } from './task.repo';

/**
 * Фейк порта `TaskRepo` для тестов UC и ER: запись — память базы, выборки —
 * `where` по ключам снимка и вопросы `TaskAr.isOpen`, `TaskAr.isExpired`, как у `TaskJsonRepo`
 * (сверяет `RepoContract`, D-128).
 */
export class TaskRepoFake
  extends MemoryRepo<TaskAr, TaskState>
  implements TaskRepo
{
  constructor() {
    super(TaskArDef, TaskAr.restore);
  }

  findById = async (uuid: string) => this.restored(uuid);
  findOpenByKey = async (kind: string, key: string) =>
    this.where((s) => s.kind === kind && s.key === key).filter((t) =>
      t.isOpen(),
    );
  findOpenByKind = async (kind: string) =>
    this.where((s) => s.kind === kind).filter((t) => t.isOpen());
  findOpenByExecutor = async (executorId: string) =>
    this.where((s) => s.executorId === executorId).filter((t) => t.isOpen());
  findOpen = async () => this.where(() => true).filter((t) => t.isOpen());
  findOpenExpired = async (at: Timestamp) =>
    this.where((s) => s.expiresAt !== undefined).filter(
      (t) => t.isOpen() && t.isExpired(at),
    );
  findByExecutor = async (executorId: string) =>
    this.where((s) => s.executorId === executorId);
  findByKey = async (kind: string, key: string) =>
    this.where((s) => s.kind === kind && s.key === key);
}
