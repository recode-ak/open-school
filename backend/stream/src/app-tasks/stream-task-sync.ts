import {
  AppTaskList,
  AppTaskSyncer,
  CloseAppTaskUcDef,
  type KeepsAppTask,
  ListAppTasksUcDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { SystemCaller } from 'dmg-core';
import type { JobReport, JobRun } from 'dmg-core/app';
import { BegunActs } from './begun-acts';
import type {
  StreamTaskSource,
  StreamTaskSyncPort,
} from './stream-task-sync.types';

/**
 * Сверка дел потоков и студентов с polis, шаг — вид: отказ одного не держит
 * другой. Очередь `tasks` взята до сбора списка и до ответа: иначе дело решат
 * между ними, а список вернёт его. Чьей судьбы не узнать — действие начато, polis
 * не показал задачи потока, — дела тех остаются как лежат, прочие сверяются.
 *
 * @see ../stream/job/sync-stream-tasks.job.test.ts
 */
export class StreamTaskSync {
  constructor(private readonly port: StreamTaskSyncPort) {}

  run(job: JobRun, sources: readonly StreamTaskSource[]): Promise<JobReport> {
    const { op, deps } = this.port;
    const { logger, clock } = deps.app;
    return deps.taskTurns.run('tasks', async () => {
      const begun = await BegunActs.read(deps);
      for (const act of begun.stuck(clock())) {
        const text = 'Дела не сверяются: начатое действие не доведено';
        logger.warn(op.ref.name, text, act);
      }
      const steps = [];
      const unread = new Set<string>();
      for (const { kinds, waiting, keepSince = false } of sources) {
        const found = await waiting();
        for (const { streamId, error } of found.ok ? found.value.unread : []) {
          const meta = { streamId, code: error.code };
          logger.warn(op.ref.name, 'Задачи потока не прочитаны', meta);
          unread.add(streamId);
        }
        steps.push(...kinds.map((kind) => ({ kind, found, keepSince })));
      }
      const syncer = this.syncer(job);
      const { processed, failed } = await job.forEach(
        steps,
        async ({ kind, found, keepSince }) => {
          if (!found.ok) return found;
          const { tasks, unread } = found.value;
          const silent = new Set(unread.map(({ streamId }) => streamId));
          const keeps: KeepsAppTask = ({ refs }) =>
            silent.has(refs.streamId ?? '') || begun.holds({ kind, refs });
          const list = AppTaskList.ofKind(kind, tasks);
          return syncer.run(list, clock(), { keeps, keepSince });
        },
      );
      return { processed, failed: failed + unread.size };
    });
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
