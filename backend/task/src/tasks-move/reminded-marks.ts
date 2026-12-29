import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { TaskMarkAr, WaitingTask } from '@o-scl/domain/task';
import { TaskMarkJsonRepo } from '../infra/task-mark.json-repo';
import type { OpenTask, PastTask, Reminded } from './reminded-marks.types';

/**
 * «Уже напоминали» прежних задач — в отметках: иначе в девять утра напомнили бы
 * снова. Закрытые тоже: по ним школа держит паузу между сводками человеку. Дела
 * в polis у закрытой нет, и отметка помнит её прежний id. Уборка — D-DEBT-73.
 *
 * @see ./reminded-marks.test.ts
 */
export class RemindedMarks {
  private readonly marks: TaskMarkJsonRepo;

  constructor(path: string) {
    this.marks = new TaskMarkJsonRepo(path);
  }

  /** Каких отметок ещё нет; `seen` — открытые дела школы в polis. */
  async missing(
    old: readonly PastTask[],
    seen: readonly OpenTask[],
  ): Promise<readonly Reminded[]> {
    const ids = new Map(
      seen.map(({ taskId, app }) => [`${app?.kind} ${app?.key}`, taskId]),
    );
    const left: Reminded[] = [];
    for (const row of old) {
      const { remindedAt: at, executorId: personId } = row;
      if (at === undefined) continue;
      const open = row.status === 'open' && ids.get(`${row.kind} ${row.key}`);
      const taskId = open || row.uuid;
      const mark = await this.marks.findOne(taskId, personId);
      if (mark?.remindedAt() !== undefined) continue;
      const { kind, key, refs, createdAt: since } = row;
      left.push({ task: { taskId, kind, key, refs, since }, personId, at });
    }
    return left;
  }

  async write(items: readonly Reminded[]): Promise<void> {
    for (const { task, personId, at } of items) {
      const { taskId, ...app } = task;
      const [waiting] = WaitingTask.own(
        [{ taskId, app: { name: SCHOOL_APP, ...app } }],
        [app.kind],
      );
      if (waiting === undefined) throw new Error(`${app.kind}: не дело школы`);
      const known = await this.marks.findOne(taskId, personId);
      const mark = known ?? RemindedMarks.made(waiting, personId, at);
      mark.remind(waiting, at, false);
      await this.marks.save(mark);
    }
  }

  private static made(task: WaitingTask, personId: string, at: number) {
    const uuid = crypto.randomUUID();
    const res = TaskMarkAr.create({ uuid, task, personId }, at);
    if (!res.ok) throw new Error(`${task.kind}: отметка не создана`);
    return res.value;
  }

  /** Когда о деле напоминали этому человеку. */
  async remindedAt(
    taskId: string,
    personId: string,
  ): Promise<number | undefined> {
    return (await this.marks.findOne(taskId, personId))?.remindedAt();
  }
}
