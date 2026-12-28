import type {
  AppTaskRow,
  AppTaskSync,
  AppTaskSynced,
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
    private readonly kind: string,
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
