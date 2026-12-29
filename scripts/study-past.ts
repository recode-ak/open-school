/**
 * study-past — разовый перенос учёбы в polis: цели студентов, их проекты и
 * уроки с прошлыми днями, затем ссылки на них в записях школы. Уборка —
 * D-DEBT-71.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/study-past.ts <шаг> --polis <адрес> --school <uuid> --file <файл> [--write]
 *
 * Шаги по порядку, каждый можно повторить:
 *   mark --write   — метка `auto` на полис школы: записи о студентах polis не
 *                    отдаст модели, собирая итог дня; без метки `write` откажет
 *   plan           — считает вызовы, пишет их в новый файл; polis и школу не меняет
 *   write --write  — пишет в polis вызовы из файла, по ответу «да»
 *   check --write  — сверяет polis с файлом; всё совпало — пишет ссылки в школу
 *   sync --write   — прогон сверки уроков: обязана ничего не открыть и не закрыть
 * `mark`, `write` и `check` без `--write` — отчёт. `--school` — uuid полиса школы.
 *
 * `POLIS_URL` из окружения не берётся (D-OS-27): адрес живого polis называют
 * сами. Код 0 — шаг сошёлся. В выводе — числа и id; в файле есть имена людей:
 * права 600, в репо и наружу не выносить.
 *
 * ⚠️ Живой polis и живая школа — только с «да» Нурболата: записанное в polis не
 * исправить. Бот остановлен от `plan` до конца `sync`, снимок polis снят до
 * `write`, сервис polis во время `write` не перезапускают. Порядок —
 * `docs/guides/ops/study-move.md`.
 */
import { polisSource, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import type { StudyPastPlan } from '@o-scl/be-stream';
import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import { ReportsModuleDef } from '@o-scl/domain/reports/contract';
import { ScriptApp } from './_app';
import { warnOnlyLogger } from './_course-client';
import { PlanFile } from './plan-file';
import { PolisLink } from './polis-link';
import { StudyPastCallLine } from './study-past/args';
import { LiveSchool } from './study-past/live-school';
import { PolisMarks } from './study-past/polis-marks';
import { PolisStudy } from './study-past/polis-study';
import { StudyPastReport } from './study-past/report';
import { StudyDiff } from './study-past/study-diff';
import type {
  CallGoals,
  ReportingMarks,
  StudyPastArgs,
  StudyPastFile,
  StudyPastPorts,
  StudySchool,
} from './study-past/study-past.types';
import { StudyPastWriter } from './study-past/writer';
import { TerminalIo } from './terminal-io';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';
/** Сколько расхождений показать: дальше видно, что дело не в одной строке. */
const SHOWN = 20;
const PROGRESS_EVERY = 50;

/** Разговор с оператором: отчёт, вопрос, запись, проверка. */
export class StudyPastRun {
  private readonly file: PlanFile<StudyPastFile>;

  private constructor(
    private readonly args: StudyPastArgs,
    private readonly ports: StudyPastPorts,
    private readonly school: StudySchool,
    private readonly call: CallGoals,
    private readonly marks: ReportingMarks,
  ) {
    this.file = new PlanFile(args.file);
  }

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    dbDir: string | undefined,
    ports: StudyPastPorts,
  ): Promise<number> {
    const { io } = ports;
    const call = new StudyPastCallLine(args).parsed();
    if (call === undefined || !dbDir) {
      io.error(dbDir ? StudyPastCallLine.USAGE : 'DB_DIR обязателен');
      return 1;
    }
    // Метка легла бы на чужой полис, а id целей посчитались бы от него
    if (call.schoolPolisId !== ports.schoolPolisId) {
      io.error(`Не тот --school: полис школы — ${ports.schoolPolisId}`);
      return 1;
    }
    try {
      const school = await ports.school(dbDir, call);
      const goals = ports.goals(call.polisUrl);
      const marks = ports.marks(call.polisUrl);
      return await new StudyPastRun(call, ports, school, goals, marks).step();
    } catch (error) {
      io.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }

  /** Порты запуска из терминала. */
  static terminalPorts(): StudyPastPorts {
    const now = () => Date.now();
    return {
      io: new TerminalIo(),
      schoolPolisId: U7_SCHOOL_STATIC.polis.id,
      school: async (dbDir, { polisUrl, schoolPolisId }) => {
        const app = await ScriptApp.create({
          dbDir,
          logger: warnOnlyLogger,
          openPolis: polisSource(polisUrl),
          schoolPolisId,
        });
        return new LiveSchool(app, dbDir, schoolPolisId, now);
      },
      goals: (polisUrl) =>
        new PolisLink(polisUrl, ProjectsModuleDef, 'study-past').call,
      marks: (polisUrl) =>
        new PolisMarks(
          new PolisLink(polisUrl, ReportsModuleDef, 'study-past').call,
        ),
      wait: (ms) => Bun.sleep(ms),
      now,
    };
  }

  private async step(): Promise<number> {
    const { mode } = this.args;
    if (mode === 'mark') return this.mark();
    if (mode === 'plan') return this.plan();
    const file = await this.file.read(this.args);
    if (!(await this.isSchoolSame(file))) return 1;
    if (mode === 'write') return this.write(file);
    return mode === 'check' ? this.check(file) : this.sync(file);
  }

  /** Метка на полисе школы действует и на потоки, поэтому ставится одна. */
  private async mark(): Promise<number> {
    const { schoolPolisId, write } = this.args;
    const polisIds = [schoolPolisId, ...(await this.school.polisIds())];
    const before = await this.unmarked(polisIds);
    if (before.length > 0 && write) {
      const question = `Поставить auto на полис школы ${schoolPolisId}?`;
      if (!this.isAgreed(question)) return 1;
      await this.marks.setAuto(schoolPolisId);
    }
    const left = before.length > 0 ? await this.unmarked(polisIds) : before;
    if (left.length > 0) return this.refuse('Метки отчётности нет', left);
    for (const polisId of polisIds) {
      const active = await this.marks.active(polisId);
      this.ports.io.log(`  ${polisId}: ${active}`);
    }
    return 0;
  }

  private async unmarked(
    polisIds: readonly string[],
  ): Promise<readonly string[]> {
    const left: string[] = [];
    for (const polisId of polisIds) {
      const active = await this.marks.active(polisId);
      if (active === undefined) left.push(polisId);
    }
    return left;
  }

  private async plan(): Promise<number> {
    const { io, now } = this.ports;
    const { polisUrl, schoolPolisId, file } = this.args;
    if (await this.file.exists()) {
      return this.refuse(`Файл уже есть, не перезаписываю: ${file}`);
    }
    const versions = await this.school.versions();
    const plan = await this.planned(PolisStudy.utcDay(now()));
    for (const line of StudyPastReport.plan(plan)) io.log(line);
    const { calls, links, numbers, problems } = plan;
    if (problems.length > 0) {
      return this.refuse('Есть помехи, файла не будет', problems);
    }
    const about = { polisUrl, schoolPolisId, versions };
    await this.file.write({ ...about, calls, links, numbers });
    io.log(`Файл: ${file}`);
    return 0;
  }

  /** Своё имя не занято самим собой: цели прошлой записи узнаём по id. */
  private async planned(today: string): Promise<StudyPastPlan> {
    const { calls } = await this.school.plan(today, new Map());
    const own = new Set(
      calls.flatMap((it) => (it.uc === 'importGoal' ? it.input.projectId : [])),
    );
    const tops = await new PolisStudy(this.call).tops(
      PolisStudy.polisIds(calls),
    );
    const taken = [...tops].map(([polisId, goals]) => {
      const others = goals.filter(({ projectId }) => !own.has(projectId));
      return [polisId, others.map(({ name }) => name)] as const;
    });
    return this.school.plan(today, new Map(taken));
  }

  private async write(file: StudyPastFile): Promise<number> {
    const { calls } = file;
    const { io, wait, now } = this.ports;
    const { polisUrl, write } = this.args;
    const diff = await this.diff(calls);
    if (diff.wrong().length > 0) {
      return this.refuse('В polis уже записано не то', diff.wrong());
    }
    const left = diff.missing().length;
    io.log(`${polisUrl}: осталось записать: ${left} из ${calls.length}`);
    if (left === 0) return 0;
    const open = await this.unmarked(PolisStudy.polisIds(calls));
    if (open.length > 0) {
      const why = 'Нет метки отчётности: записи о студентах ушли бы модели';
      return this.refuse(`${why}. Сначала mark --write`, open);
    }
    if (!write) return 0;
    const isAgreed = this.isAgreed(
      `Записать учёбу в ${polisUrl}? Снимок polis снят? Записанное не исправить.`,
    );
    if (!isAgreed || !(await this.isSchoolSame(file))) return 1;
    const from = now();
    const writer = new StudyPastWriter(this.call, wait, (count) => {
      if (count % PROGRESS_EVERY === 0) io.log(`  ${count} из ${calls.length}`);
    });
    const outcome = await writer.write(calls);
    const lines = StudyPastReport.written(outcome, calls.length, now() - from);
    const isDone = outcome.kind === 'done';
    for (const line of lines) isDone ? io.log(line) : io.error(line);
    return isDone ? 0 : 1;
  }

  private async check(file: StudyPastFile): Promise<number> {
    const { calls, links } = file;
    const { io } = this.ports;
    const diff = await this.diff(calls);
    const problems = [
      ...diff.missing().map((id) => `${id}: в polis нет`),
      ...diff.wrong(),
    ];
    if (problems.length > 0) {
      return this.refuse('polis не совпал с файлом, ссылок не пишу', problems);
    }
    io.log(`polis совпал с файлом: вызовов ${calls.length}, расхождений 0`);
    const left = await this.unlinked(links);
    io.log(`Ссылок осталось записать: ${left.length} из ${links.length}`);
    if (!this.args.write || left.length === 0) return 0;
    const isAgreed = this.isAgreed('Записать ссылки в школу? Бот остановлен?');
    if (!isAgreed || !(await this.isSchoolSame(file))) return 1;
    for (const item of left) {
      const outcome = await this.school.link(item);
      if (outcome === 'changed') {
        return this.refuse('Запись изменилась на ходу', [item.studentId]);
      }
    }
    const lost = await this.unlinked(links);
    if (lost.length > 0) {
      const ids = lost.map(({ studentId }) => studentId);
      return this.refuse('Перечитал: ссылок нет', ids);
    }
    io.log(`Записано: ${left.length}. Дальше — sync.`);
    return 0;
  }

  /** Без ссылок сверка завела бы идущим вторые цели. */
  private async sync({ links }: StudyPastFile): Promise<number> {
    const left = await this.unlinked(links);
    if (left.length > 0) {
      const ids = left.map(({ studentId }) => studentId);
      return this.refuse('Сначала check --write: ссылок нет', ids);
    }
    const { changed, failed } = await this.school.syncLessons();
    const said = `Сверка уроков: открыто и закрыто ${changed}, отказов ${failed}`;
    if (changed > 0 || failed > 0) return this.refuse(said);
    this.ports.io.log(said);
    return 0;
  }

  private async diff(calls: StudyPastFile['calls']): Promise<StudyDiff> {
    return new StudyDiff(calls, await new PolisStudy(this.call).seen(calls));
  }

  /** Перед шагом и ещё раз после «да»: над вопросом думают, а бот мог писать. */
  private async isSchoolSame(file: StudyPastFile): Promise<boolean> {
    const moved = await this.moved(file);
    if (moved.length === 0) return true;
    this.refuse('Записи школы не те, по которым считали', moved);
    return false;
  }

  /** Записи, которых при плане не было, которые пропали или ушли вперёд. */
  private async moved({
    versions,
    links,
  }: StudyPastFile): Promise<readonly string[]> {
    const before = new Map(versions.map((it) => [it.studentId, it.version]));
    const now = await this.school.versions();
    const present = new Set(now.map(({ studentId }) => studentId));
    const moved = [...before.keys()].filter((id) => !present.has(id));
    for (const { studentId, version } of now) {
      if (before.get(studentId) === version) continue;
      // Свои же ссылки версию подняли: это не чужая правка
      const own = links.find((it) => it.studentId === studentId);
      if (own && (await this.school.hasLinks(own))) continue;
      moved.push(studentId);
    }
    return moved;
  }

  private async unlinked(
    links: StudyPastFile['links'],
  ): Promise<StudyPastFile['links']> {
    const left: StudyPastFile['links'][number][] = [];
    for (const item of links) {
      if (!(await this.school.hasLinks(item))) left.push(item);
    }
    return left;
  }

  private isAgreed(question: string): boolean {
    const { io } = this.ports;
    const answer = io.prompt(`${question} Напиши «${YES}»: `);
    if (answer?.trim().toLowerCase() === YES) return true;
    io.log('Ничего не записано.');
    return false;
  }

  private refuse(what: string, lines: readonly string[] = []): 1 {
    const { io } = this.ports;
    io.error(lines.length > 0 ? `${what} (${lines.length}):` : `${what}.`);
    for (const line of lines.slice(0, SHOWN)) io.error(`  ${line}`);
    return 1;
  }
}

if (import.meta.main) {
  process.exit(
    await StudyPastRun.run(
      Bun.argv.slice(2),
      process.env.DB_DIR,
      StudyPastRun.terminalPorts(),
    ),
  );
}
