import type { Timestamp } from 'dmg-core';
import type {
  AppTask,
  AppTaskClosing,
  AppTaskRow,
  AppTaskSync,
  AppTaskSynced,
  HeldAppTask,
  KeepsAppTask,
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
   * `keepSince` — миг не сличать: дело то же, а сдвинулся он из-за соседних.
   */
  outdated(
    open: readonly OpenedAppTask[],
    at: Timestamp,
    { keepSince = false }: { readonly keepSince?: boolean } = {},
  ): AppTaskClosing[] {
    const { kind } = this;
    const waiting = new Map(this.rows.map((row) => [row.key, row.since]));
    return open.flatMap(({ app }): AppTaskClosing[] => {
      if (app?.kind !== kind) return [];
      const { key, since, expiresAt } = app;
      if (waiting.has(key)) {
        return keepSince || waiting.get(key) === since
          ? []
          : [{ kind, key, outcome: 'cancelled' }];
      }
      return expiresAt !== undefined && expiresAt <= at
        ? [{ kind, key, outcome: 'expired' }]
        : [];
    });
  }

  /**
   * Тот же список, но истёкшие дела в нём названы как лежат. Нужен, когда
   * закрывать ещё рано.
   */
  holding(open: readonly HeldAppTask[], at: Timestamp): AppTaskList {
    const waiting = new Set(this.rows.map(({ key }) => key));
    return this.keeping(
      open,
      ({ key, expiresAt }) =>
        expiresAt !== undefined && expiresAt <= at && !waiting.has(key),
    );
  }

  /**
   * Тот же список, но дела, на которые указал `isKept`, — какими их держит
   * polis: сверка их не закроет и не поправит, а тех, что там нет, не откроет.
   */
  keeping(open: readonly HeldAppTask[], isKept: KeepsAppTask): AppTaskList {
    const { kind, rows } = this;
    const lying = open.flatMap(({ app, ...task }) =>
      app?.kind === kind && isKept(app) ? [AppTaskList.lying(app, task)] : [],
    );
    return AppTaskList.of(kind, [
      ...rows.filter((row) => !isKept(row)),
      ...lying,
    ]);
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

  /** Открытая задача строкой сверки; отказавшихся не зовут заново. */
  private static lying(
    { key, refs, since, expiresAt }: NonNullable<HeldAppTask['app']>,
    { polis, text, goal, due, people = [] }: Omit<HeldAppTask, 'app'>,
  ): AppTaskRow {
    return {
      ...{ key, text, refs, since, polisId: polis.polisId },
      personIds: people.flatMap(({ person, declinedAt }) =>
        declinedAt === undefined ? [person.personId] : [],
      ),
      ...(goal && { goalId: goal.projectId }),
      ...(due !== undefined && { due }),
      ...(expiresAt !== undefined && { expiresAt }),
    };
  }
}
