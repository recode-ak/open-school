/**
 * Гейт фазы: полный набор проверок `check` без остановки на первом красном.
 *
 * Шаги берутся из скрипта `check` корневого package.json (одно место правды):
 * `bun run --parallel --no-exit-on-error` и имена скриптов — `docs:check`,
 * `docs:links`, `docs:gen:check`, `lock:check`, `lint`, `tslint`, `arch:check`,
 * `gen:e2e`, `test`. Сам `check` идёт всеми шагами сразу и сводки в конце не печатает;
 * гейт фазы — не больше `AGENT_GATE_JOBS` шагов, сводка в конце.
 *
 * Замер 2026-12-13 (`work/archive/2026-12-13-phase-gate/`): проверка «только затронутых пакетов» на пакете с зависимыми — 97 с против
 * 37 с корневого `check` (свой `tsc`, `biome` и `bun test` в каждом из 36
 * пакетов), поэтому гейт не выбирает пакеты, а идёт по дереву целиком; от
 * `git status` не зависит, работает и до коммита, и после.
 *
 * Шаги идут не больше `AGENT_GATE_JOBS` одновременно (по умолчанию
 * `DEFAULT_JOBS`): тяжёлый `test` стартует первым и занимает один
 * поток, остальные шаги идут рядом по очереди. Каждый шаг доходит до конца;
 * в конце — строка статуса и время по каждому шагу, у красных — хвост
 * вывода в stderr, код 2. Правка `state`, репозиториев и снимков — подсказка
 * про data-keeper.
 *
 * До запуска — предпроверка свежей копии (`node_modules`, `.dmg/graph.json`,
 * `data/fixtures/`): чего не хватает и какой командой, код 2, шаги не идут
 * (`docs/guides/ops/commands.md`, «Свежая копия»).
 *
 * Гейт берёт замок тяжёлого прогона сам (`scripts/heavy-run-lock.ts`): без
 * замка у предка перезапускает себя под ним.
 *
 * Запуск: `bun run scripts/agent-gate.ts`.
 */

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  GateResult,
  GateStep,
  Prerequisite,
  RunOutput,
  StepResult,
  StepRunner,
} from './agent-gate.types';
import { HeavyRunLock } from './heavy-run-lock';

/** Сколько последних строк вывода упавшей проверки отдавать агенту */
export const TAIL_LINES = 60;

/** Разбор `git status --porcelain -z`: переименование даёт оба пути */
export function parseStatus(out: string): string[] {
  const tokens = out.split('\0').filter((t) => t !== '');
  const paths: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const entry = tokens[i] as string;
    const status = entry.slice(0, 2);
    paths.push(entry.slice(3));
    if (status.includes('R') || status.includes('C')) {
      const orig = tokens[++i];
      if (orig !== undefined) paths.push(orig);
    }
  }
  return paths;
}

/** Последние `n` строк текста */
export function tail(text: string, n: number): string {
  const lines = text.trimEnd().split('\n');
  return lines.slice(-n).join('\n');
}

/** Тяжёлый шаг `check` — тесты: стартует первым */
export const HEAVY_STEP = 'test';

/** Сколько шагов идёт одновременно, если не задано иное */
export const DEFAULT_JOBS = 2;

/** Число одновременных шагов: `AGENT_GATE_JOBS` (целое ≥ 1) или `DEFAULT_JOBS` */
export function gateJobs(env: Record<string, string | undefined>): number {
  const jobs = Number(env.AGENT_GATE_JOBS);
  return Number.isInteger(jobs) && jobs >= 1 ? jobs : DEFAULT_JOBS;
}

/** Начало скрипта `check`: шаги параллельно и до конца (D-134 `dmg-core`) */
export const CHECK_PREFIX = 'bun run --parallel --no-exit-on-error';

/**
 * Шаги гейта из скрипта `check`: `CHECK_PREFIX` и имена скриптов через пробел;
 * перед ними может стоять приставка замка `HeavyRunLock.PREFIX`
 */
export class CheckSteps {
  constructor(private readonly script: string) {}

  steps(): GateStep[] {
    const trimmed = this.script.trim();
    const locked = `${HeavyRunLock.PREFIX} `;
    const script = trimmed.startsWith(locked)
      ? trimmed.slice(locked.length).trim()
      : trimmed;
    const names = script.startsWith(`${CHECK_PREFIX} `)
      ? script.slice(CHECK_PREFIX.length).trim().split(/\s+/)
      : [];
    // Имя скрипта — без кавычек, перенаправлений, подстановок и `VAR=…`:
    // разбор по пробелам испортил бы их молча — это ошибка, а не шаг
    const bad = names.find((name) => !/^[\w:.-]+$/.test(name));
    if (names.length === 0 || bad !== undefined) {
      throw new Error(
        `check: ждётся «${CHECK_PREFIX} <скрипт> …» из имён скриптов, не разобрать «${bad ?? script}»`,
      );
    }
    return names.map((name) => ({ name, cmd: ['bun', 'run', name] }));
  }

  /** Шаги из `scripts.check` package.json в корне */
  static async load(root: string): Promise<CheckSteps> {
    const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    const script = pkg.scripts?.check;
    if (typeof script !== 'string') {
      throw new Error('в корневом package.json нет скрипта check');
    }
    return new CheckSteps(script);
  }
}

/** Предпроверка свежей копии: чего не хватает до первого гейта */
export class FreshCopy {
  static readonly REQUIRED: Prerequisite[] = [
    { path: 'node_modules', command: 'bun install' },
    { path: '.dmg/graph.json', command: 'bun run graph' },
    { path: 'data/fixtures', command: 'bun run seed:fixtures' },
  ];

  constructor(private readonly exists: (path: string) => boolean) {}

  static at(root: string): FreshCopy {
    return new FreshCopy((path) => existsSync(join(root, path)));
  }

  missing(): Prerequisite[] {
    return FreshCopy.REQUIRED.filter((p) => !this.exists(p.path));
  }

  /** Текст для stderr; пусто, если копия готова */
  report(): string {
    const missing = this.missing();
    if (missing.length === 0) return '';
    const lines = missing.map((p) => `  ${p.path} — ${p.command}`);
    return `agent-gate: копия не готова к гейту, не хватает:\n${lines.join('\n')}\n(docs/guides/ops/commands.md, «Свежая копия»)`;
  }
}

/** Прогон шагов `check` без остановки на первом красном */
export class PhaseGate {
  constructor(
    private readonly steps: GateStep[],
    private readonly runner: StepRunner,
    private readonly jobs = DEFAULT_JOBS,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** Тяжёлый шаг стартует первым, чтобы идти рядом с остальными */
  private static isHeavy(step: GateStep): boolean {
    return step.name === HEAVY_STEP;
  }

  /** Сбой запуска (например, ENOENT у spawn) — красный шаг, а не обрыв гейта */
  private async runSafe(step: GateStep): Promise<RunOutput> {
    try {
      return await this.runner(step);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, output: `не удалось запустить: ${message}` };
    }
  }

  async run(): Promise<GateResult> {
    const started = this.now();
    const queue = [...this.steps].sort(
      (a, b) => Number(PhaseGate.isHeavy(b)) - Number(PhaseGate.isHeavy(a)),
    );
    const results = new Map<GateStep, StepResult>();
    const worker = async () => {
      for (let step = queue.shift(); step !== undefined; step = queue.shift()) {
        const t0 = this.now();
        const out = await this.runSafe(step);
        results.set(step, {
          name: step.name,
          ...out,
          seconds: (this.now() - t0) / 1000,
        });
      }
    };
    const width = Math.max(1, Math.min(this.jobs, this.steps.length));
    await Promise.all(Array.from({ length: width }, worker));

    const ordered = this.steps.map((s) => results.get(s) as StepResult);
    const total = (this.now() - started) / 1000;
    const status = ordered
      .map(
        (r) =>
          `${r.ok ? 'ok ' : 'КРАСНЫЙ'}  ${r.name.padEnd(18)} ${r.seconds.toFixed(1)} с`,
      )
      .join('\n');
    const failed = ordered.filter((r) => !r.ok);
    const summary = `${status}\nagent-gate: ${failed.length === 0 ? 'зелёный' : `красный (${failed.length} из ${ordered.length})`}, ${total.toFixed(1)} с`;
    if (failed.length === 0) return { code: 0, stdout: summary, stderr: '' };

    const details = failed
      .map((r) => `── ${r.name} ──\n${tail(r.output, TAIL_LINES)}`)
      .join('\n\n');
    return {
      code: 2,
      stdout: summary,
      stderr: `agent-gate: красный в ${failed.map((r) => r.name).join(', ')}. Исправь ошибки и заверши работу снова.\n\n${details}`,
    };
  }
}

/** Запуск команды с CI=true; вывод — stdout и stderr вместе */
export async function exec(cmd: string[], cwd: string): Promise<RunOutput> {
  const proc = Bun.spawn(cmd, {
    cwd,
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, CI: 'true' },
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { ok: code === 0, output: `${stdout}\n${stderr}` };
}

/** Файлы формата хранения: `state`, репозитории, снимки контента (не тесты) */
const DATA_FILE_RE =
  /(?:(?:^|[/.-])(?:state|repo)(?:\.fake)?\.ts|-repo\.ts|content-snapshot[^/]*\.ts)$/;

/**
 * Подсказка: diff затрагивает формат хранимых записей — стоит вызвать
 * data-keeper. Только подсказка, код выхода гейта не меняет.
 */
export function dataKeeperHint(paths: string[]): string | undefined {
  const files = paths.filter(
    (p) => DATA_FILE_RE.test(p) && !p.endsWith('.test.ts'),
  );
  if (files.length === 0) return undefined;
  return `agent-gate: подсказка — затронут формат хранения (${files.join(', ')}); нужен взгляд data-keeper (docs/product/people/data-keeper.md)`;
}

/** Изменённые пути рабочего дерева; разбирается только stdout git */
export function changedPaths(root: string): string[] {
  const proc = Bun.spawnSync(
    ['git', 'status', '--porcelain', '-z', '--untracked-files=all'],
    { cwd: root },
  );
  if (proc.exitCode !== 0) {
    throw new Error(`git status упал: ${proc.stderr.toString()}`);
  }
  return parseStatus(proc.stdout.toString());
}

if (import.meta.main) {
  // Тяжёлый прогон — под замком машины: замка у предка нет — перезапуск себя под ним
  const lock = HeavyRunLock.fromEnv();
  const plan = lock.plan();
  if (plan === 'take') {
    process.exit(await lock.run([process.execPath, ...process.argv.slice(1)]));
  }
  if (plan === 'none') console.error(lock.unlocked('гейт фазы'));
  const root = process.cwd();
  const notReady = FreshCopy.at(root).report();
  if (notReady) {
    console.error(notReady);
    process.exit(2);
  }
  const gate = new PhaseGate(
    (await CheckSteps.load(root)).steps(),
    (step) => exec(step.cmd, root),
    gateJobs(process.env),
  );
  const result = await gate.run();
  if (result.stdout) console.log(result.stdout);
  if (result.stderr) console.error(result.stderr);
  const hint = dataKeeperHint(changedPaths(root));
  if (hint) console.log(hint);
  process.exit(result.code);
}
