/**
 * polis-past — разовый перенос прошлых потоков школы в polis: полис, проект,
 * люди, исходы и закрытие с пометкой «перенесено». Затем — накопленное: что
 * прежняя версия записала у себя уже после переноса, с настоящими днями.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/polis-past.ts [--polis <адрес> --school <uuid>] [--left <файл>]
 *   DB_DIR=<каталог> bun run scripts/polis-past.ts --polis <адрес> --school <uuid> [--left <файл>] --write <uuid потока>…
 *   DB_DIR=<каталог> bun run scripts/polis-past.ts numbers [--write]
 *
 * Без `--write` — отчёт: дни, исходы, помехи и сколько шагов осталось; без
 * `--polis` — как если бы polis о потоках не знал. `--write` пишет только
 * названные потоки, по ответу «да», и перечитывает их. Оборвалось — запусти то
 * же ещё раз: id считаются из записей школы, второго полиса или периода не
 * будет. `--school` — uuid полиса школы, `--left` — моменты ухода из прежних
 * копий (`PastLeft`); ушедший, которого в файле нет, — помеха.
 *
 * `POLIS_URL` из окружения не берётся (D-OS-27): адрес живого polis называют
 * сами. Файлы школы перенос не меняет. `numbers --write` меняет: дописывает
 * прежним потокам номер из названия в `streams.json`.
 *
 * Код 0 — помех нет. По живому polis «шагов 0» без помех — поток перенесён и
 * polis догнал школу. «~» — день примерный. В выводе — uuid, без имён.
 *
 * ⚠️ Запись в живой polis и номера в живых данных — только с «да» Нурболата:
 * день в polis не исправить. Номера — при остановленном боте и после
 * `bun run backup`; перенос — над копией данных, накопленное — над живыми при
 * остановленном боте, перед `streams-switch.ts`. Порядок — `docs/guides/ops/data.md`.
 */
import { join, resolve } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import type { PastStreamAbout, PastStreams } from '@o-scl/be-stream';
import { JsonFile } from 'dmg-core/app';
import { PolisPastCall } from './polis-past/args';
import { LivePast } from './polis-past/live-past';
import { PastReport } from './polis-past/past-report';
import type {
  PastRow,
  PolisPastArgs,
  PolisPastPorts,
} from './polis-past/polis-past.types';
import type { ScriptIo } from './script-io.types';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';
/** Полис школы в отчёте без polis: в нём он не нужен. */
const NO_POLIS = '00000000-0000-4000-8000-000000000000';

/** Разговор с оператором: отчёт, вопрос, запись, проверка. */
export class PolisPast {
  private constructor(
    private readonly ports: PolisPastPorts,
    private readonly args: PolisPastArgs,
    private readonly live: LivePast,
  ) {}

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    dbDir: string | undefined,
    ports: PolisPastPorts,
  ): Promise<number> {
    const { io } = ports;
    const call = new PolisPastCall(args).parsed();
    if (call === undefined || !dbDir) {
      io.error(dbDir ? PolisPastCall.USAGE : 'DB_DIR обязателен');
      return 1;
    }
    try {
      const { mode, write, schoolPolisId = NO_POLIS } = call;
      const input = { ...call, dbDir, schoolPolisId };
      if (mode === 'numbers') {
        const past = await LivePast.read(input, ports);
        const path = join(resolve(dbDir), DATA_FILES.stream);
        return await PolisPast.numbers(past, path, write, io);
      }
      const live = await LivePast.open(input, ports);
      return await new PolisPast(ports, call, live).transfer();
    } catch (error) {
      io.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }

  private async transfer(): Promise<number> {
    const { io } = this.ports;
    const { write, polisUrl } = this.args;
    const chosen = this.chosen();
    if (chosen === undefined) return 1;
    const rows = await this.live.rows(chosen);
    const school = await this.live.school();
    const voices = school?.voices ?? new Set<string>();
    if (school) io.log(`Полис школы: «${school.name}», ${polisUrl}`);
    for (const line of new PastReport(rows, voices).lines()) {
      io.log(line);
    }
    const isBlocked = rows.some(({ plan }) => plan.problems.length > 0);
    if (!write) return isBlocked ? 1 : 0;
    if (isBlocked) {
      io.error('Есть помехи: ничего не записано.');
      return 1;
    }
    const steps = rows.reduce((sum, { plan }) => sum + plan.steps.length, 0);
    if (steps === 0) {
      io.log('Всё уже перенесено.');
      return 0;
    }
    const isAgreed = PolisPast.isAgreed(
      io,
      `Записать в «${school?.name}», ${polisUrl}: потоков ${rows.length}, шагов ${steps}? Дни потом не исправить.`,
    );
    if (!isAgreed) return 1;
    for (const row of rows) if (!(await this.write(row))) return 1;
    return 0;
  }

  /** Потоки отчёта или записи; нет — назван чужой id или номер не записан. */
  private chosen(): readonly PastStreamAbout[] | undefined {
    const { io } = this.ports;
    const { write, streamIds } = this.args;
    const all = this.live.past.list();
    const unknown = streamIds.filter(
      (id) => !all.some(({ streamId }) => streamId === id),
    );
    if (unknown.length > 0) {
      io.error(`Потоков с такими id нет: ${unknown.join(', ')}`);
      return undefined;
    }
    const chosen = write
      ? all.filter(({ streamId }) => streamIds.includes(streamId))
      : all;
    // Имя в polis ставится один раз: пишем только с номером, что помнит школа.
    const nameless = chosen.filter(
      ({ number, isRecorded }) =>
        number === undefined || (write && !isRecorded),
    );
    if (nameless.length === 0) return chosen;
    const titles = nameless.map(({ title }) => `«${title}»`).join(', ');
    io.error(`Номера нет — сначала numbers: ${titles}`);
    return undefined;
  }

  /** Поток целиком и проверка; отказ останавливает перенос. */
  private async write({ about, name, plan }: PastRow): Promise<boolean> {
    const { io } = this.ports;
    for (const step of plan.steps) {
      const res = await this.live.perform(step);
      if (res.kind === 'done') continue;
      const { code, payload } = res.error;
      const why = `${step.name} — ${code} ${JSON.stringify(payload ?? {})}`;
      io.error(`${name}: polis отказал: ${why}. Перенос остановлен.`);
      return false;
    }
    const { steps, problems } = (await this.live.row(about)).plan;
    if (steps.length > 0 || problems.length > 0) {
      const what = `шагов ${steps.length}, помехи: ${problems.join('; ') || 'нет'}`;
      io.error(`${name}: после записи осталось: ${what}.`);
      return false;
    }
    io.log(`${name}: перенесён.`);
    return true;
  }

  private static async numbers(
    past: PastStreams,
    path: string,
    write: boolean,
    io: ScriptIo,
  ): Promise<number> {
    const found = past
      .numbers()
      .filter(({ number, isRecorded }) => number !== undefined && !isRecorded);
    for (const { streamId, title, number } of found) {
      io.log(`${streamId} · «${title}» → ${number}`);
    }
    const problems = past.numberProblems();
    for (const problem of problems) io.error(problem);
    if (problems.length > 0) return 1;
    if (found.length === 0) io.log('Номера есть у всех потоков.');
    if (!write || found.length === 0) return 0;
    const question = `Записать номера: ${found.length}, файл ${path}?`;
    if (!PolisPast.isAgreed(io, question)) return 1;
    const byId = new Map(found.map((it) => [it.streamId, it.number]));
    const file = new JsonFile(path);
    const rows = (await file.read()) as { uuid: string }[];
    // `updatedAt` остаётся: у прежних потоков он — единственный след закрытия.
    await file.write(
      rows.map((row) => {
        const number = byId.get(row.uuid);
        return number === undefined ? row : { ...row, number };
      }),
    );
    io.log(`Записано: ${found.length}.`);
    return 0;
  }

  private static isAgreed(io: ScriptIo, question: string): boolean {
    const answer = io.prompt(`${question} Напиши «${YES}»: `);
    if (answer?.trim().toLowerCase() === YES) return true;
    io.log('Ничего не записано.');
    return false;
  }
}

if (import.meta.main) {
  process.exit(
    await PolisPast.run(
      Bun.argv.slice(2),
      process.env.DB_DIR,
      LivePast.terminalPorts(),
    ),
  );
}
