import {
  RemindTasksJobDef,
  type TaskAr,
  type TaskModuleDef,
  TaskReminders,
} from '@o-scl/domain/task';
import { ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

/**
 * Утренняя сводка: один `now()` на прогон. (1) Открытые задачи с наступившим
 * сроком — `TaskAr.expire`, шаг на задачу в своей UoW, событие `expired`
 * уходит с записью задачи. (2)
 * Исполнители с открытыми задачами — шаг на исполнителя в своей UoW: его
 * задачи и задачи тех же поводов у всех исполнителей читаются в шаге (у
 * второго исполнителя задачи «первое» уже записано первым) → `TaskReminders`
 * → напомненные в UoW, носитель сводки первым. UoW пишет по порядку и на
 * сбое останавливается: сбой записи носителя — `failed`, ни отметок, ни
 * событий исполнителя, следующий прогон повторит сводку целиком; сбой
 * задачи после носителя — сводка ушла, у незаписанной задачи отметки нет,
 * и её строка повторится в сводке после паузы (повтор, не потеря).
 *
 * @see ./remind-tasks.job.test.ts
 */
export class RemindTasksJob extends JobFromDef<
  typeof RemindTasksJobDef,
  TaskDeps
> {
  constructor(deps: TaskDeps, module: typeof TaskModuleDef) {
    super(RemindTasksJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const { tasks } = this.resolve;
    const at = this.now();
    const expired = await job.forEach(
      await tasks.findOpenExpired(at),
      async (task, uow) => {
        const res = task.expire(at);
        if (!res.ok) return res;
        if (res.value === 'expired') uow.register(task, tasks);
        return ok();
      },
    );
    const executors = [
      ...new Set((await tasks.findOpen()).map((task) => task.executorId)),
    ];
    const reminded = await job.forEach(executors, async (executorId, uow) => {
      const mine = await tasks.findByExecutor(executorId);
      const res = new TaskReminders(
        mine,
        await this.sameCases(mine),
        this.resolve.selfTouchedKinds,
      ).apply(at);
      if (!res.ok) return res;
      for (const task of res.value) uow.register(task, tasks);
      return ok();
    });
    return {
      processed: expired.processed + reminded.processed,
      failed: expired.failed + reminded.failed,
    };
  }

  /** Задачи поводов открытых задач исполнителя у всех исполнителей, и закрытые. */
  private async sameCases(mine: readonly TaskAr[]): Promise<TaskAr[]> {
    const found: TaskAr[] = [];
    for (const task of mine.filter((t) => t.isOpen())) {
      const { kind, key } = task.view();
      found.push(...(await this.resolve.tasks.findByKey(kind, key)));
    }
    return found;
  }
}
