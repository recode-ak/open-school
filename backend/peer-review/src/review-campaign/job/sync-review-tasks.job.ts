import {
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import {
  type AppTask,
  AppTaskList,
  AppTaskSyncer,
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import type { Timestamp } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { WindowTasks } from '../window-tasks';

/**
 * Сверка дел окон отзывов с polis, шаг — вид: отказ одного не держит другой.
 * Очередь `tasks` взята до чтения окон и до ответа: иначе отзыв, написанный
 * между ними, вернул бы закрытое дело. Дела истёкших окон — «срок вышел», но
 * только днём (`ExpiryHours`): ночью они остаются открытыми до девяти.
 *
 * @see ./sync-review-tasks.job.test.ts
 */
export class SyncReviewTasksJob extends JobFromDef<
  typeof SyncReviewTasksJobDef,
  PeerReviewDeps
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(SyncReviewTasksJobDef, deps, module);
  }

  protected run(job: JobRun): Promise<JobReport> {
    return this.resolve.taskTurns.run('tasks', async () => {
      const at = this.now();
      const tasks = await this.waiting(at);
      const lists = Object.values(PEER_REVIEW_TASK_KINDS).map((kind) =>
        AppTaskList.ofKind(kind, tasks),
      );
      const syncer = this.syncer(job.trace);
      const holdExpired = !this.resolve.expiryHours.has(at);
      return job.forEach(lists, (list) =>
        syncer.run(list, at, { holdExpired }),
      );
    });
  }

  private async waiting(at: Timestamp): Promise<AppTask[]> {
    const windows = await this.resolve.campaigns.findExpiringAfter(at);
    const rule = new WindowTasks(this.resolve);
    const tasks = await Promise.all(windows.map((it) => rule.waiting(it, at)));
    return tasks.flat();
  }

  private syncer(trace: Trace): AppTaskSyncer {
    const { caller } = this;
    return new AppTaskSyncer({
      list: (kind) =>
        this.call(ListAppTasksUcDef, { app: SCHOOL_APP, kind }, caller, trace),
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      sync: (input) => this.call(SyncAppTasksUcDef, input, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    });
  }
}
