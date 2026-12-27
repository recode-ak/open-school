/**
 * polis-past — разовый перенос прошлых потоков школы в polis: полис, проект,
 * люди, исходы и закрытие с пометкой «перенесено». Что было после появления
 * авторов и периодов, досылает сверка (`syncStreamPolises`).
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
 * сверка с ним согласна. «~» — день примерный. В выводе — uuid, без имён.
 *
 * ⚠️ Запись в живой polis и номера в живых данных — только с «да» Нурболата:
 * день в polis не исправить. Номера — при остановленном боте и после
 * `bun run backup`; перенос — над копией данных и до включения сверки
 * (`School.polis`). Порядок — `docs/guides/ops/data.md`.
 */
import { join, resolve } from 'node:path';
import {
  DATA_FILES,
  polisSource,
  U7_SCHOOL_ID,
  U7_SCHOOL_STATIC,
} from '@o-scl/assembly';
import {
  type PastNow,
  type PastStreamAbout,
  PastStreams,
} from '@o-scl/be-stream';
import {
  CourseModuleDef,
  GetModuleTitleUcDef,
} from '@o-scl/domain/course/contract';
import type { Timestamp } from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import { NUR_UUID, ScriptApp } from './_app';
import { warnOnlyLogger } from './_course-client';
import type { LapseScriptIo } from './lapse.types';
import { PolisPastCall } from './polis-past/args';
import { PastReport } from './polis-past/past-report';
import { PolisLink } from './polis-past/polis-link';
import type {
  PastRow,
  PastSchool,
  PolisPastArgs,
} from './polis-past/polis-past.types';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';
/** Начало имён потоков школы в polis; решил Нурболат. */
const NAME_PREFIX = 'u7-school';
/** Полис школы в отчёте без polis: в нём он не нужен. */
const NO_POLIS = '00000000-0000-4000-8000-000000000000';

/** Чем скрипт пользуется кроме данных; тест подменяет. */
export type PolisPastPorts = {
  readonly io: LapseScriptIo;
  /** Приложение школы над каталогом и polis по адресу; нет адреса — без polis. */
  readonly open: (dbDir: string, url: string | undefined) => Promise<ScriptApp>;
  readonly wait: (ms: number) => Promise<void>;
  readonly now: () => Timestamp;
};

const terminalPorts: PolisPastPorts = {
  io: {
    log: (line) => console.log(line),
    error: (line) => console.error(line),
    prompt: (question) => prompt(question),
  },
  open: (dbDir, url) =>
    ScriptApp.create({
      dbDir,
      logger: warnOnlyLogger,
      openPolis: polisSource(url),
    }),
  wait: (ms) => Bun.sleep(ms),
  now: () => Date.now(),
};

/** Разговор с оператором: отчёт, вопрос, запись, проверка. */
export class PolisPast {
  private constructor(
    private readonly ports: PolisPastPorts,
    private readonly args: PolisPastArgs,
    private readonly past: PastStreams,
    private readonly app: ScriptApp,
    private readonly link: PolisLink,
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
      const { leftFile, schoolPolisId = NO_POLIS } = call;
      const streamFile = join(resolve(dbDir), DATA_FILES.stream);
      const past = await PastStreams.read({
        streamFile,
        studentFile: join(resolve(dbDir), DATA_FILES.student),
        schoolId: U7_SCHOOL_ID,
        schoolPolisId,
        moverId: NUR_UUID,
        lastBefore: U7_SCHOOL_STATIC.streamNumberBase,
        at: ports.now(),
        ...(leftFile !== undefined && { leftFile }),
      });
      if (call.mode === 'numbers') {
        return await PolisPast.numbers(past, streamFile, call.write, io);
      }
      const app = await ports.open(dbDir, call.polisUrl);
      const link = new PolisLink(app, ports.wait);
      return await new PolisPast(ports, call, past, app, link).transfer();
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
    const rows: PastRow[] = [];
    for (const about of chosen) rows.push(await this.row(about));
    const school = await this.school();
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
    const all = this.past.list();
    const unknown = streamIds.filter(
      (id) => !all.some(({ streamId }) => streamId === id),
    );
    if (unknown.length > 0) {
      io.error(`Прошлых потоков с такими id нет: ${unknown.join(', ')}`);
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
      const res = await this.link.perform(step);
      if (res.ok) continue;
      const { code, payload } = res.error;
      const why = `${step.name} — ${code} ${JSON.stringify(payload ?? {})}`;
      io.error(`${name}: polis отказал: ${why}. Перенос остановлен.`);
      return false;
    }
    const now = await this.now(about);
    const { steps, problems } = this.past.plan(about.streamId, name, now);
    if (steps.length > 0 || problems.length > 0) {
      const what = `шагов ${steps.length}, помехи: ${problems.join('; ') || 'нет'}`;
      io.error(`${name}: после записи осталось: ${what}.`);
      return false;
    }
    io.log(`${name}: перенесён.`);
    return true;
  }

  private async row(about: PastStreamAbout): Promise<PastRow> {
    const name = await this.name(about);
    const now = await this.now(about);
    return { about, name, plan: this.past.plan(about.streamId, name, now) };
  }

  private async now({ ids }: PastStreamAbout): Promise<PastNow | undefined> {
    if (this.args.polisUrl === undefined) return undefined;
    const now = await this.link.read(ids);
    if (!now.ok) throw new Error(`polis не прочитан: ${now.error.code}`);
    return now.value;
  }

  /** Нет — отчёт без polis. */
  private async school(): Promise<PastSchool | undefined> {
    const { schoolPolisId } = this.args;
    if (schoolPolisId === undefined) return undefined;
    const school = await this.link.school(schoolPolisId);
    if (!school.ok) {
      throw new Error(`полис школы не прочитан: ${school.error.code}`);
    }
    return school.value;
  }

  private async name({ streamId, moduleId }: PastStreamAbout): Promise<string> {
    // Название модуля отдаётся только приложению, не человеку.
    const module = await this.app.runAsApp(
      'polis-past',
      CourseModuleDef,
      GetModuleTitleUcDef,
      { moduleId },
    );
    if (!module.ok) throw new Error(`модуль потока: ${module.error.code}`);
    return this.past.name(streamId, NAME_PREFIX, module.value.title);
  }

  private static async numbers(
    past: PastStreams,
    path: string,
    write: boolean,
    io: LapseScriptIo,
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

  private static isAgreed(io: LapseScriptIo, question: string): boolean {
    const answer = io.prompt(`${question} Напиши «${YES}»: `);
    if (answer?.trim().toLowerCase() === YES) return true;
    io.log('Ничего не записано.');
    return false;
  }
}

if (import.meta.main) {
  process.exit(
    await PolisPast.run(Bun.argv.slice(2), process.env.DB_DIR, terminalPorts),
  );
}
