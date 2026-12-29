import {
  TaskMarkAr,
  TaskMarkArDef,
  type TaskMarkState,
} from '@o-scl/domain/task';
import { MemoryRepo } from 'dmg-core/testing';
import type { TaskMarkRepo } from './task-mark.repo';

/** Фейк порта для тестов операций; сверяет с `TaskMarkJsonRepo` `RepoContract` (D-128). */
export class TaskMarkRepoFake
  extends MemoryRepo<TaskMarkAr, TaskMarkState>
  implements TaskMarkRepo
{
  constructor() {
    super(TaskMarkArDef, TaskMarkAr.restore);
  }

  findById = async (uuid: string) => this.restored(uuid);
  findOne = async (taskId: string, personId: string) =>
    this.where((s) => s.taskId === taskId && s.personId === personId)[0];
  findByPerson = async (personId: string) =>
    this.where((s) => s.personId === personId);
  findByTasks = async (taskIds: readonly string[]) =>
    this.where((s) => taskIds.includes(s.taskId));
}
