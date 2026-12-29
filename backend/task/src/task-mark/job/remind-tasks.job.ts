import { ListAppTasksUcDef, SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  ReminderTime,
  RemindTasksJobDef,
  type TaskModuleDef,
  TaskReminders,
  WaitingTask,
} from '@o-scl/domain/task';
import { ok, type Timestamp } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { TaskDeps } from '../../task.module';

/**
 * Утренняя сводка: дела школы из polis одним чтением → люди → шаг на человека в
 * своей UoW. Отметки читаются в шаге: у второго исполнителя того же дела
 * «первое» уже записано первым. Носитель сводки пишется первым, а UoW на сбое
 * останавливается: не записался он — нет ни отметок, ни событий человека, и
 * следующий прогон, через час, повторит сводку целиком.
 *
 * Прогон — в очереди `tasks`, снаружи шагов: дело, открытое или закрытое
 * посреди него, дождётся конца.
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
    const at = new ReminderTime(this.now()).slot();
    if (at === undefined) return { processed: 0, failed: 0 };
    return this.resolve.taskTurns.run('tasks', () => this.remind(job, at));
  }

  private async remind(job: JobRun, at: Timestamp): Promise<JobReport> {
    const { marks, kinds, selfTouchedKinds } = this.resolve;
    const rows = await this.call(
      ListAppTasksUcDef,
      { app: SCHOOL_APP },
      this.caller,
      job.trace,
    );
    // Сводка этого дня не потеряна: следующий прогон решит на тот же миг
    if (!rows.ok) return { processed: 0, failed: 1 };
    // Решаем на миг девяти, но прогон мог запоздать: истёкшее с тех пор — мимо
    const now = this.now();
    const tasks = WaitingTask.own(rows.value, kinds).filter(
      (task) => !task.isExpired(now),
    );
    const people = [...new Set(tasks.flatMap((task) => task.personIds))];
    return job.forEach(people, async (personId, uow) => {
      const mine = tasks.filter((task) => task.personIds.includes(personId));
      const known = [
        ...(await marks.findByPerson(personId)),
        ...(await marks.findByTasks(mine.map((task) => task.taskId))).filter(
          (mark) => !mark.isOf(personId),
        ),
      ];
      const res = new TaskReminders(
        personId,
        mine,
        known,
        selfTouchedKinds,
      ).apply(at, () => crypto.randomUUID());
      if (!res.ok) return res;
      for (const mark of res.value) uow.register(mark, marks);
      return ok();
    });
  }
}
