/**
 * stream-signals — выкатка и откат задач потоков п5: «пора запустить поток»
 * (`stream.startDue`) и «поток можно завершить» (`stream.completable`).
 *
 * Отчёт до выкатки (по умолчанию, только чтение): по `DB_DIR` — какие задачи
 * откроет первая сверка: потоки в наборе, у которых уже «пора»
 * (`StreamAr.isStartDue`), и идущие потоки, которые «можно завершить»
 * (`StreamMembersDqs.completable`). Правила — доменные, те же, что у
 * `SyncStreamTasksJob`. Число и для каждого потока: `uuid`, название, вид.
 * `--at <ISO>` — момент выкатки, по умолчанию сейчас.
 *
 * Откат (`--rollback`): прежний код не знает этих видов задач, а «Мои задачи»
 * на нём показали бы их без обработчика. Без `--apply` — только отчёт:
 * число и `uuid` открытых задач двух видов в `task/tasks.json`. С `--apply` —
 * отчёт, вопрос в терминале и запись только на «да»: задачи закрываются так
 * же, как модуль задач закрывает задачу, — `TaskAr.close('cancelled')` (поля те же): статус
 * `closed`, исход `cancelled`, `closedAt` = `updatedAt` = момент записи,
 * `version` + 1. Остальные записи и поля файла не трогаются; запись —
 * `JsonFile` (атомарно).
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/stream-signals.ts [--at <ISO>]
 *   DB_DIR=<каталог> bun run scripts/stream-signals.ts --rollback [--apply]
 *
 * ⚠️ Откат — только с подтверждения Нурболата. Порядок: остановить бота
 * (`pm2 stop o-school-bot`), `bun run backup`, отчёт, `--apply`, checkout
 * прежнего тега, `bun run data:audit` на его коде. Правка мимо модуля задач
 * в лог операций не попадает: отчёт скрипта хранит координатор. Отчёт
 * несёт названия потоков; на живых данных — только с разрешения Нурболата.
 */
import { join } from 'node:path';
import { DATA_FILES, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { StreamJsonRepo, StudentJsonRepo } from '@o-scl/be-stream';
import {
  SchoolDay,
  STREAM_TASK_KINDS,
  StreamMembersDqs,
} from '@o-scl/domain/stream/contract';
import type { TaskOutcome } from '@o-scl/domain/task/contract';
import { LocalZone } from '@o-scl/kernel';
import type { Timestamp } from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import type { LapseScriptIo } from './lapse.types';
import type { SignalArgs, SignalKind, SignalRow } from './stream-signals.types';

/** Виды задач п5 — единственное, что трогает откат. */
const KINDS: readonly SignalKind[] = [
  STREAM_TASK_KINDS.startDue,
  STREAM_TASK_KINDS.completable,
];

/** Запись задачи на диске — только то, что читает откат; прочее не трогается. */
const StoredTask = v.looseObject({
  uuid: v.string(),
  kind: v.string(),
  status: v.string(),
  version: v.number(),
});
const StoredTasks = v.array(StoredTask);

/** Исход, с которым модуль задач закрывает задачу, снятую владельцем. */
const CANCELLED: TaskOutcome = 'cancelled';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/** Выкатка и откат задач потоков п5 над каталогом данных. */
export class StreamSignals {
  private constructor(private readonly dbDir: string) {}

  static of(dbDir: string): StreamSignals {
    return new StreamSignals(dbDir);
  }

  /**
   * Запуск из терминала. Отчёт — код 0; `--rollback --apply` пишет на «да»
   * (код 0), иначе ничего не записано (код 1). Неверные аргументы, нечитаемые
   * данные — сообщение и код 1.
   */
  static async run(
    args: readonly string[],
    dbDir: string,
    io: LapseScriptIo,
  ): Promise<number> {
    const parsed = StreamSignals.parse(args);
    if (parsed === undefined) {
      io.error(
        'Аргументы: [--at <ISO>] | --rollback [--apply], например --at 2027-01-15T12:00:00Z',
      );
      return 1;
    }
    const signals = StreamSignals.of(dbDir);
    try {
      return parsed.rollback
        ? await signals.rollback(parsed.apply, io)
        : await signals.report(parsed.at, io);
    } catch (error) {
      io.error(`Данные не прочитаны: ${String(error)}`);
      return 1;
    }
  }

  /** Задачи, которые откроет первая сверка в момент `at`. */
  async rows(at: Timestamp): Promise<SignalRow[]> {
    const streams = new StreamJsonRepo(join(this.dbDir, DATA_FILES.stream));
    const students = new StudentJsonRepo(join(this.dbDir, DATA_FILES.student));
    const day = new SchoolDay(LocalZone.of(U7_SCHOOL_STATIC.timeZone));
    const rows: SignalRow[] = [];
    for (const stream of await streams.findAll({ status: 'enrollment' })) {
      if (stream.isStartDue(day, at)) {
        rows.push(StreamSignals.row(stream, STREAM_TASK_KINDS.startDue));
      }
    }
    const running = await streams.findAll({ status: 'active' });
    const members =
      running.length === 0
        ? []
        : await students.findByStreams(running.map((stream) => stream.uuid));
    for (const stream of running) {
      const own = members.filter((student) =>
        student.belongsToStream(stream.uuid),
      );
      if (new StreamMembersDqs(stream, own).completable()) {
        rows.push(StreamSignals.row(stream, STREAM_TASK_KINDS.completable));
      }
    }
    return rows;
  }

  private static row(
    stream: { uuid: string; view(): { title: string } },
    kind: SignalKind,
  ): SignalRow {
    return { streamId: stream.uuid, title: stream.view().title, kind };
  }

  private async report(at: Timestamp, io: LapseScriptIo): Promise<number> {
    const rows = await this.rows(at);
    io.log(
      `Задачи, которые откроет первая сверка на ${new Date(at).toISOString()}:`,
    );
    for (const row of rows) {
      io.log(`  ${row.streamId} · «${row.title}» · ${row.kind}`);
    }
    io.log(`Всего: ${rows.length}`);
    return 0;
  }

  private async rollback(apply: boolean, io: LapseScriptIo): Promise<number> {
    const file = new JsonFile(join(this.dbDir, DATA_FILES.task));
    const data = await file.read();
    if (!v.is(StoredTasks, data)) {
      io.error('Файл задач не найден или это не массив записей.');
      return 1;
    }
    const open = data.filter(
      (row) => row.status === 'open' && KINDS.includes(row.kind as SignalKind),
    );
    io.log('Открытые задачи потоков п5:');
    for (const row of open) {
      io.log(`  ${row.uuid} · ${row.kind}`);
    }
    io.log(`Всего: ${open.length}`);
    if (!apply || open.length === 0) return 0;
    const answer = io.prompt(
      `Закрыть ${open.length} задач с исходом «cancelled»? Напиши «${YES}»: `,
    );
    if (answer?.trim().toLowerCase() !== YES) {
      io.log('Ничего не записано.');
      return 1;
    }
    const at = Date.now();
    const closing = new Set<unknown>(open);
    const next = data.map((row) =>
      closing.has(row) ? StreamSignals.closed(row, at) : row,
    );
    await file.write(next);
    io.log(
      `Закрыто: ${open.length}. Дальше — checkout прежнего тега и bun run data:audit.`,
    );
    return 0;
  }

  /**
   * Запись, закрытая как `TaskAr.close('cancelled', at)`: статус `closed`,
   * исход, `closedAt` = `updatedAt` = `at`, `version` + 1; прочие поля — как были.
   */
  private static closed(
    row: v.InferOutput<typeof StoredTask>,
    at: Timestamp,
  ): Record<string, unknown> {
    return {
      ...row,
      status: 'closed',
      outcome: CANCELLED,
      closedAt: at,
      updatedAt: at,
      version: row.version + 1,
    };
  }

  /** Режим и момент; незнакомый аргумент, неверный `--at`, `--apply` без отката — `undefined`. */
  private static parse(args: readonly string[]): SignalArgs | undefined {
    let rollback = false;
    let apply = false;
    let at: Timestamp = Date.now();
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--rollback') rollback = true;
      else if (arg === '--apply') apply = true;
      else if (arg === '--at') {
        at = Date.parse(args[++i] ?? '');
        if (Number.isNaN(at)) return undefined;
      } else return undefined;
    }
    if (apply && !rollback) return undefined;
    return { rollback, apply, at };
  }
}

if (import.meta.main) {
  process.exit(
    await StreamSignals.run(
      Bun.argv.slice(2),
      process.env.DB_DIR ?? 'data',
      consoleIo,
    ),
  );
}
