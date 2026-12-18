/**
 * Замок тяжёлого прогона: гейт фазы, `check` и `test` всего репо идут по
 * одному на машину — прогон другой копии или проекта рядом роняет тесты по
 * времени (`docs/guides/ops/commands.md`, «Гейт по уровням»).
 *
 * Имя замка — переменная `HEAVY_RUN_LOCK` из привязки проекта к среде, нет её —
 * `/tmp/open-school-check.lock`. Замок — `flock -o <замок> <команда>`: те же
 * правила, что у ручного `flock`, а дескриптор замка потомкам команды не
 * достаётся — повисший процесс теста не держит замок после прогона.
 *
 * Вложенный захват того же файла (внешний `flock … bun run check`, шаг `test`
 * внутри `check`) повесил бы прогон: новый дескриптор ждёт замок, который
 * держит его же предок. Поэтому замок второй раз не берётся, если его взяла
 * обёртка выше (метка `HEAVY_RUN_LOCK_HELD` в среде команды) или держит
 * процесс-предок (`/proc/locks`, Linux) — внешний `flock <замок> <команда>`.
 * Захват дескриптором (`exec 9>…; flock 9`) держит вышедший процесс — его
 * не узнать, такой прогон ждёт сам себя.
 *
 * Запуск: `bun scripts/heavy-run-lock.ts <команда…>`; код выхода — команды.
 */

import { readFileSync, statSync } from 'node:fs';
import type { LockFileId, LockPlan, ProcReader } from './heavy-run-lock.types';

/** Кто держит замки и кто предки процесса — по `/proc` (Linux) */
export class ProcLocks {
  constructor(private readonly read: ProcReader) {}

  /** Настоящий `/proc`; нет файла — `undefined` */
  static system(): ProcLocks {
    return new ProcLocks((path) => {
      try {
        return readFileSync(path, 'utf8');
      } catch {
        return undefined;
      }
    });
  }

  /** Устройство и inode файла в форме `/proc/locks` (`dev_t` glibc) */
  static fileId(path: string): LockFileId {
    const { dev, ino } = statSync(path, { bigint: true });
    return {
      major: Number(((dev >> 8n) & 0xfffn) | ((dev >> 32n) & ~0xfffn)),
      minor: Number((dev & 0xffn) | ((dev >> 12n) & ~0xffn)),
      inode: Number(ino),
    };
  }

  /**
   * pid процессов, держащих `flock` на файле. Строка `/proc/locks`:
   * `N: FLOCK  ADVISORY  WRITE <pid> <major>:<minor>:<inode> 0 EOF`, устройство
   * шестнадцатеричное; ждущий захват — со стрелкой `->`, он не держит.
   */
  holders(file: LockFileId): number[] {
    const pids: number[] = [];
    for (const line of (this.read('/proc/locks') ?? '').split('\n')) {
      const [, kind, pid, major, minor, inode] =
        line.match(
          /^\d+:\s+(\S+)\s+\S+\s+\S+\s+(\d+)\s+([0-9a-f]+):([0-9a-f]+):(\d+)\s/,
        ) ?? [];
      if (
        kind === 'FLOCK' &&
        Number.parseInt(major as string, 16) === file.major &&
        Number.parseInt(minor as string, 16) === file.minor &&
        Number(inode) === file.inode
      ) {
        pids.push(Number(pid));
      }
    }
    return pids;
  }

  /** Цепочка родителей процесса, без него самого */
  ancestors(pid: number): number[] {
    const chain: number[] = [];
    for (let ppid = this.parent(pid); ppid > 0; ppid = this.parent(ppid)) {
      chain.push(ppid);
    }
    return chain;
  }

  private parent(pid: number): number {
    const status = this.read(`/proc/${pid}/status`);
    return Number(status?.match(/^PPid:\s*(\d+)/m)?.[1] ?? 0);
  }
}

/** Замок тяжёлого прогона: один на машину, имя — из привязки к среде */
export class HeavyRunLock {
  static readonly ENV = 'HEAVY_RUN_LOCK';
  /** Метка в среде команды под взятым замком: вложенный захват узнаётся и без `/proc` */
  static readonly HELD_ENV = 'HEAVY_RUN_LOCK_HELD';
  static readonly FALLBACK = '/tmp/open-school-check.lock';
  /** Приставка скриптов `package.json`, идущих под замком */
  static readonly PREFIX = 'bun scripts/heavy-run-lock.ts';

  static path(env: Record<string, string | undefined>): string {
    return env[HeavyRunLock.ENV] || HeavyRunLock.FALLBACK;
  }

  static fromEnv(env = process.env): HeavyRunLock {
    return new HeavyRunLock(
      HeavyRunLock.path(env),
      Bun.which('flock'),
      ProcLocks.system(),
      env,
    );
  }

  constructor(
    readonly path: string,
    private readonly flock: string | null,
    private readonly procs: ProcLocks,
    private readonly env: Record<string, string | undefined> = {},
    private readonly log: (line: string) => void = (line) =>
      console.error(line),
  ) {}

  /** Держатели замка; файла ещё нет — никто */
  private holders(): number[] {
    try {
      return this.procs.holders(ProcLocks.fileId(this.path));
    } catch {
      return [];
    }
  }

  plan(): LockPlan {
    if (this.flock === null) return 'none';
    if (this.env[HeavyRunLock.HELD_ENV] === this.path) return 'held';
    const ancestors = new Set(this.procs.ancestors(process.pid));
    return this.holders().some((pid) => ancestors.has(pid)) ? 'held' : 'take';
  }

  /** Предупреждение: `flock` нет, `what` идёт без замка */
  unlocked(what: string): string {
    return `heavy-run-lock: flock нет в PATH — «${what}» идёт без замка ${this.path}`;
  }

  /** Команда под замком (или без него — по `plan`); код выхода — команды */
  async run(cmd: string[]): Promise<number> {
    const plan = this.plan();
    if (plan === 'none') this.log(this.unlocked(cmd.join(' ')));
    if (plan === 'take') {
      const busy = this.holders();
      if (busy.length > 0) {
        this.log(
          `heavy-run-lock: жду замок ${this.path} (держит pid ${busy.join(', ')})`,
        );
      }
    }
    const full =
      plan === 'take' ? [this.flock as string, '-o', this.path, ...cmd] : cmd;
    const proc = Bun.spawn(full, {
      stdin: 'inherit',
      stdout: 'inherit',
      stderr: 'inherit',
      env:
        plan === 'take'
          ? { ...process.env, [HeavyRunLock.HELD_ENV]: this.path }
          : process.env,
    });
    return proc.exited;
  }
}

if (import.meta.main) {
  const cmd = process.argv.slice(2);
  if (cmd.length === 0) {
    console.error('запуск: bun scripts/heavy-run-lock.ts <команда…>');
    process.exit(2);
  }
  process.exit(await HeavyRunLock.fromEnv().run(cmd));
}
