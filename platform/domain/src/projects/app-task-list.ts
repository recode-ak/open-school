import type { Timestamp } from 'dmg-core';
import type {
  AppTask,
  AppTaskClosing,
  AppTaskRow,
  AppTaskSync,
  AppTaskSynced,
  HeldAppTask,
  OpenedAppTask,
} from './app-task-list.types';

/** Больше polis за раз не принимает, а делить список нельзя. */
const LIMIT = 1000;

/**
 * Все открытые задачи одного вида для сверки (`syncAppTasks`). Строка без людей
 * выпадает, повтор ключа и больше 1000 строк — ошибка школы: иначе polis
 * отказал бы всему списку. Длину `text` и `key` (до 500) здесь не проверяют,
 * хотя и она роняет весь список.
 *
 * @see ./app-task-list.test.ts
 */
export class AppTaskList {
  private constructor(
    readonly kind: string,
    private readonly rows: AppTaskRow[],
  ) {}

  static of(kind: string, rows: readonly AppTaskRow[]): AppTaskList {
    const kept = rows.filter(({ personIds }) => personIds.length > 0);
    const keys = new Set<string>();
    for (const { key } of kept) {
      if (keys.has(key)) {
        throw new Error(`Сверка ${kind}: ключ повторён — ${key}`);
      }
      keys.add(key);
    }
    if (kept.length > LIMIT) {
      throw new Error(
        `Сверка ${kind}: строк ${kept.length}, а за раз — до ${LIMIT}`,
      );
    }
    return new AppTaskList(kind, kept);
  }

  /** Список вида из дел, где есть и другие: правило владельца отдаёт все. */
  static ofKind(kind: string, tasks: readonly AppTask[]): AppTaskList {
    const own = tasks.filter((task) => task.kind === kind);
    return AppTaskList.of(
      kind,
      own.map(({ kind: _, ...row }) => row),
    );
  }

  /**
   * Что закрыть до сверки — ей самой этого не сказать. У открытой задачи polis
   * оставляет прежний миг, поэтому ту, что ждут заново, закрывают и открывают
   * снова; а не названную сверка закрыла бы «отменено», хотя у неё вышел срок.
   */
  outdated(open: readonly OpenedAppTask[], at: Timestamp): AppTaskClosing[] {
    const { kind } = this;
    const waiting = new Map(this.rows.map((row) => [row.key, row.since]));
    return open.flatMap(({ app }): AppTaskClosing[] => {
      if (app?.kind !== kind) return [];
      const { key, since, expiresAt } = app;
      if (waiting.has(key)) {
        return waiting.get(key) === since
          ? []
          : [{ kind, key, outcome: 'cancelled' }];
      }
      return expiresAt !== undefined && expiresAt <= at
        ? [{ kind, key, outcome: 'expired' }]
        : [];
    });
  }

  /**
   * Тот же список, но истёкшие дела в нём названы как лежат: сверка их не
   * закроет, и polis перемены не увидит. Нужен, когда закрывать ещё рано.
   * Цели и дня «сделать до» у дел со сроком нет — их список не повторяет.
   */
  holding(open: readonly HeldAppTask[], at: Timestamp): AppTaskList {
    const { kind, rows } = this;
    const waiting = new Set(rows.map(({ key }) => key));
    const held = open.flatMap(({ polis, text, app, people = [] }) => {
      if (app?.kind !== kind || waiting.has(app.key)) return [];
      const { key, refs, since, expiresAt } = app;
      if (expiresAt === undefined || expiresAt > at) return [];
      const personIds = people.flatMap(({ person, declinedAt }) =>
        declinedAt === undefined ? [person.personId] : [],
      );
      const { polisId } = polis;
      return [{ key, text, refs, personIds, polisId, since, expiresAt }];
    });
    return AppTaskList.of(kind, [...rows, ...held]);
  }

  /** `quiet` — людям не сообщать. */
  input({ quiet = false }: { quiet?: boolean } = {}): AppTaskSync {
    const { kind, rows } = this;
    return { kind, items: rows, ...(quiet && { quiet: true as const }) };
  }

  /** Строки, которые polis не записал, — словами для журнала. */
  refusals({ refused }: AppTaskSynced): string[] {
    return refused.map(
      ({ key, code }) => `Задачу ${this.kind} ${key} polis не взял: ${code}`,
    );
  }
}
