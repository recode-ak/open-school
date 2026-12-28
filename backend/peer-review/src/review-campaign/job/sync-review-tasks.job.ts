import {
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review';
import {
  type AppTask,
  AppTaskList,
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { ok, type Timestamp } from 'dmg-core';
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
      return job.forEach(lists, (list) => this.sync(list, at, job.trace));
    });
  }

  private async waiting(at: Timestamp): Promise<AppTask[]> {
    const windows = await this.resolve.campaigns.findExpiringAfter(at);
    const rule = new WindowTasks(this.resolve);
    const tasks = await Promise.all(windows.map((it) => rule.waiting(it, at)));
    return tasks.flat();
  }

  private async sync(waiting: AppTaskList, at: Timestamp, trace: Trace) {
    const { kind } = waiting;
    const mine = { app: SCHOOL_APP, kind };
    const open = await this.call(ListAppTasksUcDef, mine, this.caller, trace);
    if (!open.ok) return open;
    const list = this.resolve.expiryHours.has(at)
      ? waiting
      : waiting.holding(open.value, at);
    for (const task of list.outdated(open.value, at)) {
      const res = await this.call(CloseAppTaskUcDef, task, this.caller, trace);
      if (!res.ok) return res;
    }
    const input = list.input();
    const res = await this.call(SyncAppTasksUcDef, input, this.caller, trace);
    if (!res.ok) return res;
    const { logger } = this.resolve.app;
    for (const line of list.refusals(res.value)) {
      logger.warn(this.def.name, line);
    }
    const { opened, closed } = res.value;
    if (opened + closed > 0) {
      const text = `Сверка задач: открыто ${opened}, закрыто ${closed}`;
      logger.info(this.def.name, text, { kind });
    }
    return ok();
  }
}
