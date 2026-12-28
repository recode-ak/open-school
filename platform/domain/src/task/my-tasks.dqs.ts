import type { Timestamp } from 'dmg-core';
import type { MyTasksSlice } from './my-tasks.types';
import type { TaskAr } from './task/task.ar';

/**
 * Задачи «На мне» по одной (DOM-07): открытые задачи исполнителя, давние первыми
 * (`isOpenedBefore`); задачи с наступившим к `at` сроком (`isExpired`) не
 * показываются и не считаются, даже если задание их ещё не закрыло.
 * Страница за краем — последняя, задач нет — страница 0 без задачи. Порядок
 * — правило домена, выборка репозитория его не знает (D-87).
 */
export class MyTasksDqs {
  private readonly ordered: readonly TaskAr[];

  constructor(tasks: readonly TaskAr[], at: Timestamp) {
    this.ordered = tasks
      .filter((task) => !task.isExpired(at))
      .sort((a, b) => (a.isOpenedBefore(b) ? -1 : b.isOpenedBefore(a) ? 1 : 0));
  }

  /** Страница `requested` (с нуля), суженная до существующих. */
  page(requested: number): MyTasksSlice {
    const total = this.ordered.length;
    if (total === 0) return { total, page: 0 };
    const page = Math.min(requested, total - 1);
    return { total, page, task: this.ordered[page] };
  }

  /** Номер (с нуля) задачи повода `kind`/`key`; такой среди этих задач нет — `undefined`. */
  pageOf(kind: string, key: string): number | undefined {
    const at = this.ordered.findIndex((task) => task.isFor(kind, key));
    return at < 0 ? undefined : at;
  }
}
