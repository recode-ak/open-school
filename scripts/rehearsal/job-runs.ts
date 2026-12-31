import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { JOB_RUNS_FILE, OPLOG_DIR } from '@o-scl/assembly';

type Entry = {
  readonly kind: string;
  readonly op: string;
  readonly result: {
    readonly ok: boolean;
    readonly output?: {
      readonly processed?: number;
      readonly failed?: number;
    };
  };
};
type LastRuns = { readonly lastRuns?: Readonly<Record<string, number>> };

/**
 * Прогоны заданий бота по его журналу операций. Журнал бота о чистой сверке
 * молчит, а здесь она видна — и то, что она была, и то, чем кончилась.
 */
export class JobRuns {
  private readonly dir: string;
  /** Длина прежних записей: на копии бота могли запускать и раньше. */
  private readonly before: ReadonlyMap<string, number>;

  /** Создан до запуска бота: считается только записанное после. */
  constructor(private readonly dbDir: string) {
    this.dir = join(dbDir, OPLOG_DIR);
    this.before = new Map(
      this.files().map((name) => [name, statSync(join(this.dir, name)).size]),
    );
  }

  /** Скольких людей задание `op` проверило: сообщение получает не каждый. */
  processed(op: string): number {
    const mine = this.entries().filter((it) => it.op === op);
    const counts = mine.map(({ result }) => result.output?.processed ?? 0);
    return counts.reduce((sum, n) => sum + n, 0);
  }

  /** Шло ли задание `op` с мига `since` по часам бота. */
  isRunSince(op: string, since: number): boolean {
    const file = join(this.dbDir, JOB_RUNS_FILE);
    if (!existsSync(file)) return false;
    const { lastRuns }: LastRuns = JSON.parse(readFileSync(file, 'utf8'));
    return (lastRuns?.[op] ?? 0) >= since;
  }

  /** Сверки дел с polis: сколько прогонов и какие сейчас с отказом. */
  syncs(): { readonly runs: number; readonly failing: readonly string[] } {
    const jobs = this.entries().filter(
      ({ kind, op }) => kind === 'job' && /^sync\w+Tasks$/.test(op),
    );
    const last = new Map(jobs.map((it) => [it.op, it.result]));
    const failing = [...last]
      .filter(([, { ok, output }]) => !ok || (output?.failed ?? 0) > 0)
      .map(([op]) => op);
    return { runs: jobs.length, failing };
  }

  private files(): readonly string[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir)
      .filter((name) => name.endsWith('.jsonl'))
      .sort();
  }

  private entries(): readonly Entry[] {
    return this.files().flatMap((name) =>
      readFileSync(join(this.dir, name))
        .subarray(this.before.get(name) ?? 0)
        .toString()
        .split('\n')
        .filter(Boolean)
        .map((line): Entry => JSON.parse(line)),
    );
  }
}
