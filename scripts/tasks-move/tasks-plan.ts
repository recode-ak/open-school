import type { AppTaskSync } from '@o-scl/domain/projects/contract';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import { MOVED_KINDS } from './kinds.const';
import type { OldTask, WaitingTasks } from './tasks-move.types';

const DAY_MS = 24 * 60 * 60 * 1000;

type Row = {
  readonly id: string;
  readonly kind: string;
  readonly since: number;
};

/**
 * План переноса: что откроется в polis и чем это отличается от прежнего файла.
 *
 * @see ./tasks-plan.test.ts
 */
export class TasksPlan {
  constructor(
    private readonly waiting: WaitingTasks,
    private readonly old: readonly OldTask[],
  ) {}

  /**
   * Списки к записи. «Завершить поток» сверка школы назвала, ещё не видя в polis
   * дел, которые держат поток, — они в этом же плане.
   */
  lists(): readonly AppTaskSync[] {
    const { lists } = this.waiting;
    const { completable } = STREAM_TASK_KINDS;
    const held = new Set(
      lists
        .filter(({ kind }) => kind !== completable)
        .flatMap(({ items }) => items.map(({ polisId }) => polisId)),
    );
    return lists.map((list) =>
      list.kind === completable
        ? {
            ...list,
            items: list.items.filter(({ polisId }) => !held.has(polisId)),
          }
        : list,
    );
  }

  problems(): readonly string[] {
    const { lists, problems } = this.waiting;
    const kinds = lists.map(({ kind }) => kind);
    return [
      ...problems,
      ...MOVED_KINDS.filter((it) => !kinds.includes(it)).map(
        (it) => `${it}: сверка вида не прошла`,
      ),
      ...kinds
        .filter((it, i) => !MOVED_KINDS.includes(it) || kinds.indexOf(it) < i)
        .map((it) => `${it}: лишняя сверка`),
    ];
  }

  /** Числа и виды: людей и id в отчёте нет. */
  report(): readonly string[] {
    const planned = this.lists().flatMap(TasksPlan.rowsOf);
    const open = this.old
      .filter(({ status }) => status === 'open')
      .map(TasksPlan.rowOf);
    const known = new Map(open.map((it) => [it.id, it]));
    const names = new Set(planned.map(({ id }) => id));
    const same = planned.filter(({ id }) => known.has(id));
    const shifts = same
      .map(({ id, since }) => Math.abs(since - (known.get(id)?.since ?? since)))
      .filter((it) => it > 0);
    const far = Math.ceil(Math.max(0, ...shifts) / DAY_MS);
    return [
      ...this.lists().map(
        ({ kind, items }) => `  ${kind}: задач ${items.length}`,
      ),
      `Всего людям: ${planned.length}, в прежнем файле открыто ${open.length}`,
      `  те же: ${same.length}; ждут с другого мига: ${shifts.length}, разница до ${far} сут`,
      `  новые: ${TasksPlan.byKind(planned.filter(({ id }) => !known.has(id)))}`,
      `  больше не ждут: ${TasksPlan.byKind(open.filter(({ id }) => !names.has(id)))}`,
      `Напоминали: ${this.old.filter((it) => it.remindedAt !== undefined).length}`,
    ];
  }

  private static rowsOf(this: void, { kind, items }: AppTaskSync): Row[] {
    return items.flatMap(({ key, personIds, since = 0 }) =>
      personIds.map((personId) => ({
        id: `${kind} ${key} ${personId}`,
        kind,
        since,
      })),
    );
  }

  private static rowOf(this: void, it: OldTask): Row {
    const { kind, key, executorId, createdAt } = it;
    return { id: `${kind} ${key} ${executorId}`, kind, since: createdAt };
  }

  private static byKind(rows: readonly Row[]): string {
    if (rows.length === 0) return '0';
    const groups = Map.groupBy(rows, ({ kind }) => kind);
    const said = [...groups].map(([kind, them]) => `${kind} ${them.length}`);
    return `${rows.length} (${said.join(', ')})`;
  }
}
