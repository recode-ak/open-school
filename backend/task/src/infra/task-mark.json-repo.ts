import {
  TaskMarkAr,
  TaskMarkArDef,
  type TaskMarkState,
} from '@o-scl/domain/task';
import { JsonFile, type StoredRecord, VersionedRepository } from 'dmg-core/app';
import * as v from 'valibot';
import type { TaskMarkRepo } from '../task-mark/task-mark.repo';

const Rows = v.array(TaskMarkArDef.state);

/**
 * Отметки в JSON-файле (D-36, D-118): массив снапшотов. Запись — под замком:
 * чтение → сверка версии → запись атомарны в процессе; файл — через `JsonFile`.
 */
export class TaskMarkJsonRepo
  extends VersionedRepository<TaskMarkAr>
  implements TaskMarkRepo
{
  readonly aggregate = TaskMarkArDef;
  private readonly file: JsonFile;

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(uuid: string): Promise<TaskMarkAr | undefined> {
    return (await this.where((r) => r.uuid === uuid))[0];
  }

  async findOne(
    taskId: string,
    personId: string,
  ): Promise<TaskMarkAr | undefined> {
    const found = await this.where(
      (r) => r.taskId === taskId && r.personId === personId,
    );
    return found[0];
  }

  async findByPerson(personId: string): Promise<TaskMarkAr[]> {
    return this.where((r) => r.personId === personId);
  }

  async findByTasks(taskIds: readonly string[]): Promise<TaskMarkAr[]> {
    return this.where((r) => taskIds.includes(r.taskId));
  }

  protected async stored(uuid: string): Promise<StoredRecord | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: TaskMarkAr): Promise<void> {
    const next = (await this.rows()).filter((r) => r.uuid !== ar.uuid);
    next.push(ar.snapshot());
    await this.file.write(next);
  }

  private async where(
    match: (row: TaskMarkState) => boolean,
  ): Promise<TaskMarkAr[]> {
    return (await this.rows()).filter(match).map(TaskMarkAr.restore);
  }

  private async rows(): Promise<TaskMarkState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
