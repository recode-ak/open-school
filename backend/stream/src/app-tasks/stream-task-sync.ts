import {
  AppTaskList,
  AppTaskSyncer,
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { SystemCaller } from 'dmg-core';
import type { JobReport, JobRun } from 'dmg-core/app';
import type {
  StreamTaskSource,
  StreamTaskSyncPort,
} from './stream-task-sync.types';

/**
 * Сверка дел потоков и студентов с polis, шаг — вид: отказ одного не держит
 * другой. Очередь `tasks` взята до сбора списка и до ответа: иначе дело решат
 * между ними, а список вернёт его. Есть «начато» — ждёт следующего прогона: чем
 * действие кончится, в записях ещё не видно.
 *
 * @see ../student/job/sync-student-tasks.job.test.ts
 */
export class StreamTaskSync {
  constructor(private readonly port: StreamTaskSyncPort) {}

  run(job: JobRun, sources: readonly StreamTaskSource[]): Promise<JobReport> {
    const { deps } = this.port;
    return deps.taskTurns.run('tasks', async () => {
      if (await this.hasBegun()) return { processed: 0, failed: 0 };
      const steps = [];
      for (const { kinds, waiting } of sources) {
        const tasks = await waiting();
        steps.push(...kinds.map((kind) => ({ kind, tasks })));
      }
      const syncer = this.syncer(job);
      return job.forEach(steps, async ({ kind, tasks }) => {
        if (!tasks.ok) return tasks;
        const list = AppTaskList.ofKind(kind, tasks.value);
        return syncer.run(list, deps.app.clock());
      });
    });
  }

  private async hasBegun(): Promise<boolean> {
    const { streams, students } = this.port.deps;
    const marks = [...(await streams.marks()), ...(await students.marks())];
    return marks.some(({ begun }) => begun !== undefined);
  }

  private syncer({ trace }: JobRun): AppTaskSyncer {
    const { op, deps } = this.port;
    const { facades } = deps;
    const app = new SystemCaller(op.ref);
    return new AppTaskSyncer({
      list: (kind) =>
        facades.call(ListAppTasksUcDef, { app: SCHOOL_APP, kind }, app, trace),
      close: (task) => facades.call(CloseAppTaskUcDef, task, app, trace),
      sync: (input) => facades.call(SyncAppTasksUcDef, input, app, trace),
      ...{ logger: deps.app.logger, name: op.ref.name },
    });
  }
}
