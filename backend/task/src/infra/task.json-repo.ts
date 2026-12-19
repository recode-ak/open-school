import { TaskAr, TaskArDef, type TaskState } from '@o-scl/domain/task';
import type { Timestamp } from 'dmg-core';
import { JsonFile, type StoredRecord, VersionedRepository } from 'dmg-core/app';
import * as v from 'valibot';
import type { TaskRepo } from '../task/task.repo';

const Rows = v.array(TaskArDef.state);

/**
 * Задачи в JSON-файле (D-36, D-118): массив снапшотов. Только хранение —
 * состояние разбирает схема Def, агрегат восстанавливает `TaskAr.restore`;
 * признаки «открыта» и «срок наступил» в выборках — вопросы `TaskAr.isOpen`
 * и `TaskAr.isExpired` (D-87).
 * Запись — под замком: чтение → сверка версии → запись атомарны в процессе;
 * файл — через `JsonFile`.
 */
export class TaskJsonRepo
  extends VersionedRepository<TaskAr>
  implements TaskRepo
{
  readonly aggregate = TaskArDef;
  private readonly file: JsonFile;

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(uuid: string): Promise<TaskAr | undefined> {
    const row = (await this.rows()).find((r) => r.uuid === uuid);
    return row && TaskAr.restore(row);
  }

  async findOpenByKey(kind: string, key: string): Promise<TaskAr[]> {
    return (await this.where((r) => r.kind === kind && r.key === key)).filter(
      (task) => task.isOpen(),
    );
  }

  async findOpenByKind(kind: string): Promise<TaskAr[]> {
    return (await this.where((r) => r.kind === kind)).filter((task) =>
      task.isOpen(),
    );
  }

  async findOpenByExecutor(executorId: string): Promise<TaskAr[]> {
    return (await this.where((r) => r.executorId === executorId)).filter(
      (task) => task.isOpen(),
    );
  }

  async findOpen(): Promise<TaskAr[]> {
    return (await this.where(() => true)).filter((task) => task.isOpen());
  }

  async findOpenExpired(at: Timestamp): Promise<TaskAr[]> {
    return (await this.where((r) => r.expiresAt !== undefined)).filter(
      (task) => task.isOpen() && task.isExpired(at),
    );
  }

  async findByExecutor(executorId: string): Promise<TaskAr[]> {
    return this.where((r) => r.executorId === executorId);
  }

  async findByKey(kind: string, key: string): Promise<TaskAr[]> {
    return this.where((r) => r.kind === kind && r.key === key);
  }

  protected async stored(uuid: string): Promise<StoredRecord | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: TaskAr): Promise<void> {
    const next = (await this.rows()).filter((r) => r.uuid !== ar.uuid);
    next.push(ar.snapshot());
    await this.file.write(next);
  }

  private async where(match: (row: TaskState) => boolean): Promise<TaskAr[]> {
    return (await this.rows()).filter(match).map(TaskAr.restore);
  }

  private async rows(): Promise<TaskState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
