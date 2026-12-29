/**
 * tasks-move — разовый перенос открытых задач школы в polis и откат к прежнему
 * файлу. Уборка — D-DEBT-73.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/tasks-move.ts <шаг> --polis <адрес> --school <uuid> [--file <файл>] [--write]
 *
 * Шаги по порядку, каждый можно повторить:
 *   plan           — собирает сверками школы полный список каждого вида и пишет
 *                    в новый файл; polis и записи школы не меняет
 *   write --write  — тихо сверяет polis со списками из файла, по ответу «да»
 *   check --write  — сверяет polis с файлом; всё совпало — переносит «уже
 *                    напоминали» в `task/marks.json` и ставит отметку о переносе
 *   back --write   — откат: `task/tasks.json` — как сейчас в polis, отметка снята,
 *                    задачи школы в polis закрыты
 * Без `--write` — отчёт. `--school` — uuid полиса школы.
 *
 * `POLIS_URL` из окружения не берётся (D-OS-27): адрес живого polis называют
 * сами. Код 0 — шаг сошёлся. В выводе — числа, виды и id; в файле есть id людей
 * и имена студентов: права 600, в репо и наружу не выносить.
 *
 * ⚠️ Живой polis и живая школа — только с «да» Нурболата. Бот остановлен от
 * `plan` до запуска новой версии. Порядок — `docs/guides/ops/tasks-move.md`.
 */
import { join } from 'node:path';
import {
  DATA_FILES,
  OLD_TASKS_FILE,
  TASKS_MOVED_FILE,
  U7_SCHOOL_STATIC,
} from '@o-scl/assembly';
import {
  type AppTaskSync,
  ListAppTasksUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { CoreErrors } from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import { PlanFile } from './plan-file';
import { PolisLink } from './polis-link';
import { TasksMoveCallLine } from './tasks-move/args';
import { MOVED_KINDS } from './tasks-move/kinds.const';
import { OldTasksFile } from './tasks-move/old-tasks';
import { RemindedMarks } from './tasks-move/reminded-marks';
import { SchoolWaiting } from './tasks-move/school-waiting';
import { TasksBack } from './tasks-move/tasks-back';
import { TasksDiff } from './tasks-move/tasks-diff';
import type {
  CallTasks,
  SeenTask,
  TasksMoveArgs,
  TasksMoveFile,
  TasksMovePorts,
} from './tasks-move/tasks-move.types';
import { TasksPlan } from './tasks-move/tasks-plan';
import { TerminalIo } from './terminal-io';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';
/** Сколько расхождений показать: дальше видно, что дело не в одной строке. */
const SHOWN = 20;

/** Разговор с оператором: отчёт, вопрос, запись, проверка. */
export class TasksMoveRun {
  private readonly file: PlanFile<TasksMoveFile>;
  private readonly old: OldTasksFile;
  private readonly marks: RemindedMarks;
  private readonly moved: JsonFile;
  private readonly call: CallTasks;

  private constructor(
    private readonly args: TasksMoveArgs,
    private readonly dbDir: string,
    private readonly ports: TasksMovePorts,
  ) {
    this.file = new PlanFile(args.file);
    this.old = new OldTasksFile(join(dbDir, OLD_TASKS_FILE));
    this.marks = new RemindedMarks(join(dbDir, DATA_FILES['task-mark']));
    this.moved = new JsonFile(join(dbDir, TASKS_MOVED_FILE));
    this.call = ports.tasks(args.polisUrl);
  }

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    dbDir: string | undefined,
    ports: TasksMovePorts,
  ): Promise<number> {
    const { io } = ports;
    const call = new TasksMoveCallLine(args).parsed();
    if (call === undefined || !dbDir) {
      io.error(dbDir ? TasksMoveCallLine.USAGE : 'DB_DIR обязателен');
      return 1;
    }
    // Задачи легли бы в чужой полис
    if (call.schoolPolisId !== ports.schoolPolisId) {
      io.error(`Не тот --school: полис школы — ${ports.schoolPolisId}`);
      return 1;
    }
    try {
      return await new TasksMoveRun(call, dbDir, ports).step();
    } catch (error) {
      io.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }

  /** Порты запуска из терминала. */
  static terminalPorts(): TasksMovePorts {
    return {
      io: new TerminalIo(),
      schoolPolisId: U7_SCHOOL_STATIC.polis.id,
      waiting: (dbDir, address) => new SchoolWaiting(dbDir, address).read(),
      tasks: (polisUrl) =>
        new PolisLink(polisUrl, ProjectsModuleDef, 'tasks-move').call,
      now: () => Date.now(),
    };
  }

  private async step(): Promise<number> {
    const { mode } = this.args;
    if (mode === 'back') return this.back();
    if (await this.isMoved()) {
      return this.refuse('Задачи уже перенесены: отметка о переносе стоит');
    }
    if (mode === 'plan') return this.plan();
    const file = await this.file.read(this.args);
    if (file.oldSum !== (await this.old.sum())) {
      return this.refuse('Прежний файл задач изменился после plan');
    }
    return mode === 'write' ? this.write(file) : this.check(file);
  }

  private async plan(): Promise<number> {
    const { io } = this.ports;
    const { polisUrl, schoolPolisId, file } = this.args;
    if (await this.file.exists()) {
      return this.refuse(`Файл уже есть, не перезаписываю: ${file}`);
    }
    const oldSum = await this.old.sum();
    const waiting = await this.ports.waiting(this.dbDir, this.args);
    const plan = new TasksPlan(waiting, await this.old.rows());
    for (const line of plan.report()) io.log(line);
    const problems = plan.problems();
    if (problems.length > 0) {
      return this.refuse('Есть помехи, файла не будет', problems);
    }
    const lists = plan.lists();
    await this.file.write({ polisUrl, schoolPolisId, oldSum, lists });
    io.log(`Файл: ${file}`);
    return 0;
  }

  private async write({ lists }: TasksMoveFile): Promise<number> {
    const { io } = this.ports;
    const { polisUrl, write } = this.args;
    const left = new TasksDiff(lists, await this.seen()).lines();
    io.log(`${polisUrl}: расхождений с файлом: ${left.length}`);
    if (left.length === 0 || !write) return 0;
    if (!this.isAgreed(`Записать задачи в ${polisUrl}? Бот остановлен?`)) {
      return 1;
    }
    return this.sync(lists);
  }

  /**
   * Тихие сверки по одной. Исход неизвестен — стоп без повтора: polis мог
   * записать задачи без истории, и это сначала смотрят.
   */
  private async sync(lists: readonly AppTaskSync[]): Promise<number> {
    const { io } = this.ports;
    for (const { kind, items } of lists) {
      const input = { kind, items: [...items], quiet: true as const };
      const res = await this.call(SyncAppTasksUcDef, input);
      if (!res.ok) {
        const { code } = res.error;
        const isSilent = code === CoreErrors.SERVICE_UNAVAILABLE.code;
        return this.refuse(
          isSilent
            ? `${kind}: polis молчит или сломался, записано ли — неизвестно. Сначала проверь историю polis, потом повтори`
            : `${kind}: polis отказал — ${code}`,
        );
      }
      const { opened, closed, refused } = res.value;
      io.log(`  ${kind}: открыто ${opened}, закрыто ${closed}`);
      if (refused.length > 0) {
        const lines = refused.map(({ key, code }) => `${key}: ${code}`);
        return this.refuse(`${kind}: polis не взял`, lines);
      }
    }
    return 0;
  }

  private async check({ lists }: TasksMoveFile): Promise<number> {
    const { io, now } = this.ports;
    const { polisUrl, schoolPolisId, write } = this.args;
    const seen = await this.seen();
    const wrong = new TasksDiff(lists, seen).lines();
    if (wrong.length > 0) {
      return this.refuse('polis не совпал с файлом, отметки не ставлю', wrong);
    }
    const count = lists.reduce((sum, { items }) => sum + items.length, 0);
    io.log(`polis совпал с файлом: задач ${count}, расхождений 0`);
    const waiting = await this.ports.waiting(this.dbDir, this.args);
    if (waiting.problems.length > 0) {
      return this.refuse('Сверки школы не прошли', waiting.problems);
    }
    const first = new TasksDiff(waiting.lists, seen).lines();
    io.log(`Первая сверка бота изменит задач: ${first.length}`);
    for (const line of first.slice(0, SHOWN)) io.log(`  ${line}`);
    const left = await this.marks.missing(await this.old.rows(), seen);
    io.log(`«Уже напоминали» перенести: ${left.length}`);
    if (!write) return 0;
    if (!this.isAgreed('Поставить отметку о переносе? Бот остановлен?')) {
      return 1;
    }
    await this.marks.write(left);
    const at = new Date(now()).toISOString();
    await this.moved.write({ at, polisUrl, schoolPolisId, tasks: count });
    io.log('Перенос закончен: новая версия запустится.');
    return 0;
  }

  /**
   * Прежний файл — до отметки, а polis — после неё: обрыв посередине повтор
   * доводит до конца и файл по уже закрытым делам второй раз не пишет.
   */
  private async back(): Promise<number> {
    const { io, now } = this.ports;
    const { polisUrl, write } = this.args;
    const seen = await this.seen();
    const isMoved = await this.isMoved();
    io.log(`${polisUrl}: открыто задач школы: ${seen.length}`);
    io.log(
      isMoved
        ? 'Отметка о переносе стоит: прежний файл задач будет переписан по polis'
        : 'Отметки о переносе нет: прежний файл задач не меняю',
    );
    if (!write || (!isMoved && seen.length === 0)) return 0;
    if (!this.isAgreed(`Закрыть их в ${polisUrl}? Бот остановлен?`)) return 1;
    if (isMoved) {
      const rows = await this.oldRows(seen, now());
      await this.old.write(rows);
      await Bun.file(this.moved.path).delete();
      const open = rows.filter(({ status }) => status === 'open').length;
      io.log(`Прежний файл: записей ${rows.length}, открыто ${open}`);
    }
    const code = await this.sync(
      MOVED_KINDS.map((kind) => ({ kind, items: [] })),
    );
    if (code !== 0) return code;
    const left = await this.seen();
    if (left.length > 0) return this.refuse(`Осталось открыто: ${left.length}`);
    io.log('Задач школы в polis не осталось: можно запускать прежнюю версию.');
    return 0;
  }

  private async oldRows(seen: readonly SeenTask[], at: number) {
    const reminded = new Map<string, number>();
    for (const { taskId, people = [] } of seen) {
      for (const { person } of people) {
        const said = await this.marks.remindedAt(taskId, person.personId);
        if (said !== undefined)
          reminded.set(`${taskId} ${person.personId}`, said);
      }
    }
    const old = await this.old.rows();
    return new TasksBack(old, seen, (taskId, personId) =>
      reminded.get(`${taskId} ${personId}`),
    ).rows(at, () => crypto.randomUUID());
  }

  private isMoved(): Promise<boolean> {
    return Bun.file(this.moved.path).exists();
  }

  /** Открытые дела школы, кроме уроков. Не прочитал — исключение. */
  private async seen(): Promise<readonly SeenTask[]> {
    const res = await this.call(ListAppTasksUcDef, { app: SCHOOL_APP });
    if (!res.ok) throw new Error(`Задачи polis: ${res.error.code}`);
    return res.value.filter(({ app }) => app && MOVED_KINDS.includes(app.kind));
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
    await TasksMoveRun.run(
      Bun.argv.slice(2),
      process.env.DB_DIR,
      TasksMoveRun.terminalPorts(),
    ),
  );
}
