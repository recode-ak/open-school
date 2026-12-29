import type { OldTask, SeenTask } from './tasks-move.types';

/** Когда о деле напоминали этому человеку; нет — ни разу. */
type RemindedAt = (taskId: string, personId: string) => number | undefined;

/**
 * Прежний файл, каким его застала бы прежняя версия: открыто ровно то, что
 * открыто в polis, с прежними «уже напоминали». Без этого она до своей сверки —
 * тихой, раз в сутки — показывала бы решённые дела, а о ждущих напомнила бы
 * людям ещё раз.
 *
 * @see ./tasks-back.test.ts
 */
export class TasksBack {
  constructor(
    private readonly old: readonly OldTask[],
    private readonly seen: readonly SeenTask[],
    private readonly remindedAt: RemindedAt,
  ) {}

  rows(at: number, newId: () => string): readonly OldTask[] {
    const open = new Map(
      this.old
        .filter(({ status }) => status === 'open')
        .map((it) => [TasksBack.idOf(it.kind, it.key, it.executorId), it]),
    );
    const waiting = this.seen.flatMap(({ taskId, app, people = [] }) => {
      if (app === undefined) return [];
      const { kind, key, refs, since, expiresAt } = app;
      const called = people.filter((it) => it.declinedAt === undefined);
      return called.map(({ person: { personId } }): OldTask => {
        const known = open.get(TasksBack.idOf(kind, key, personId));
        const reminded = this.remindedAt(taskId, personId);
        return {
          uuid: known?.uuid ?? newId(),
          createdAt: since,
          updatedAt: at,
          version: known ? (known.version ?? 0) + 1 : 0,
          ...{ kind, key, refs, executorId: personId, status: 'open' },
          ...(expiresAt !== undefined && { expiresAt }),
          ...(reminded !== undefined && { remindedAt: reminded }),
        };
      });
    });
    const kept = new Set(waiting.map(({ uuid }) => uuid));
    const past = this.old
      .filter(({ uuid }) => !kept.has(uuid))
      .map((it) => (it.status === 'open' ? TasksBack.closed(it, at) : it));
    return [...past, ...waiting];
  }

  /** Чем кончилось, знает только polis: прежней версии исход не нужен. */
  private static closed(it: OldTask, at: number): OldTask {
    const version = (it.version ?? 0) + 1;
    const end = { status: 'closed', outcome: 'cancelled', closedAt: at };
    return { ...it, ...end, updatedAt: at, version } as OldTask;
  }

  private static idOf(kind: string, key: string, personId: string): string {
    return `${kind} ${key} ${personId}`;
  }
}
