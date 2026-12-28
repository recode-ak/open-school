import type { Timestamp } from 'dmg-core';
import type { MyTasksSlice } from './my-tasks.types';
import { WaitingTask } from './waiting-task';

/**
 * Задачи «На мне» по одной (DOM-07), давние первыми. Задачи с вышедшим к `at`
 * сроком не показываются и не считаются, даже если сверка их ещё не закрыла.
 * Страница за краем — последняя, задач нет — страница 0 без задачи.
 */
export class MyTasksDqs {
  private readonly ordered: readonly WaitingTask[];

  constructor(tasks: readonly WaitingTask[], at: Timestamp) {
    this.ordered = WaitingTask.oldestFirst(
      tasks.filter((task) => !task.isExpired(at)),
    );
  }

  /** Страница `requested` (с нуля), суженная до существующих. */
  page(requested: number): MyTasksSlice {
    const total = this.ordered.length;
    const page = Math.max(0, Math.min(requested, total - 1));
    const task = this.ordered[page];
    return task ? { total, page, task } : { total, page };
  }

  /** Номер (с нуля) задачи `kind`/`key`; такой среди этих задач нет — `undefined`. */
  pageOf(kind: string, key: string): number | undefined {
    const at = this.ordered.findIndex((task) => task.isFor(kind, key));
    return at < 0 ? undefined : at;
  }
}
