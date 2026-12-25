/**
 * leave-return — выкатка и откат просьбы вернуться (работа «Уход и возврат»,
 * Ф2): поле записи `StudentState.returnRequest` и задача ментора
 * `stream.returnRequest`.
 *
 * Отчёт (по умолчанию, только чтение): по `DB_DIR` — записи с просьбой
 * (`uuid` записи, поток, «ждёт» или «отклонена» и момент) и открытые задачи
 * `stream.returnRequest` в `task/tasks.json`. Причины отказа и имена в отчёт
 * не попадают.
 *
 * Откат (`--rollback`): прежний код поле записи отбрасывает (люди остаются
 * «ушёл», просьбы пропадают), а вид задачи не знает — «Мои задачи» показали бы
 * его без обработчика. Без `--apply` — только отчёт: число и `uuid` открытых
 * задач вида. С `--apply` — отчёт, вопрос в терминале и запись только на
 * «да»: задачи закрываются так же, как модуль задач закрывает задачу, —
 * `TaskAr.close('cancelled')` (поля те же): статус `closed`, исход
 * `cancelled`, `closedAt` = `updatedAt` = момент записи, `version` + 1.
 * Остальные записи и поля файла не трогаются; записи студентов — тоже;
 * запись — `JsonFile` (атомарно).
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/leave-return.ts
 *   DB_DIR=<каталог> bun run scripts/leave-return.ts --rollback [--apply]
 *
 * ⚠️ Откат — только с подтверждения Нурболата. Порядок (план leave-return
 * § 5): остановить бота (`pm2 stop o-school-bot`) → `bun run backup` →
 * `--rollback` (отчёт) → `--rollback --apply` → checkout прежнего тега →
 * `bun run data:audit` на его коде. Правка мимо модуля задач в лог операций
 * не попадает: отчёт скрипта хранит координатор.
 */
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import type { TaskOutcome } from '@o-scl/domain/task/contract';
import type { Timestamp } from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import type { LapseScriptIo } from './lapse.types';
import type { LeaveReturnArgs } from './leave-return.types';

/** Вид задачи просьбы — единственное, что трогает откат. */
const KIND = STREAM_TASK_KINDS.returnRequest;

/** Запись задачи на диске — только то, что читает откат; прочее не трогается. */
const StoredTask = v.looseObject({
  uuid: v.string(),
  kind: v.string(),
  status: v.string(),
  version: v.number(),
});
const StoredTasks = v.array(StoredTask);

/** Запись студента на диске — только просьба; причина отказа не читается. */
const StoredStudent = v.looseObject({
  uuid: v.string(),
  streamId: v.string(),
  returnRequest: v.optional(
    v.looseObject({
      at: v.number(),
      declined: v.optional(v.looseObject({ at: v.number() })),
    }),
  ),
});
const StoredStudents = v.array(StoredStudent);

/** Исход, с которым модуль задач закрывает задачу, снятую владельцем. */
const CANCELLED: TaskOutcome = 'cancelled';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/** Отчёт и откат просьбы вернуться над каталогом данных. */
export class LeaveReturn {
  private constructor(private readonly dbDir: string) {}

  static of(dbDir: string): LeaveReturn {
    return new LeaveReturn(dbDir);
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
    const parsed = LeaveReturn.parse(args);
    if (parsed === undefined) {
      io.error('Аргументы: без флагов | --rollback [--apply]');
      return 1;
    }
    const script = LeaveReturn.of(dbDir);
    try {
      return parsed.rollback
        ? await script.rollback(parsed.apply, io)
        : await script.report(io);
    } catch (error) {
      io.error(`Данные не прочитаны: ${String(error)}`);
      return 1;
    }
  }

  private async report(io: LapseScriptIo): Promise<number> {
    const students = await new JsonFile(
      join(this.dbDir, DATA_FILES.student),
    ).read();
    if (!v.is(StoredStudents, students)) {
      io.error('Файл записей не найден или это не массив записей.');
      return 1;
    }
    const asked = students.filter((row) => row.returnRequest !== undefined);
    io.log('Записи с просьбой вернуться:');
    for (const row of asked) io.log(`  ${LeaveReturn.requestLine(row)}`);
    io.log(`Записей с просьбой: ${asked.length}`);
    const open = await this.openTasks(io);
    if (open === undefined) return 1;
    io.log('Открытые задачи просьбы:');
    for (const row of open) io.log(`  ${row.uuid} · ${row.kind}`);
    io.log(`Открытых задач просьбы: ${open.length}`);
    return 0;
  }

  /** Строка записи: `uuid`, поток и состояние просьбы с моментом. */
  private static requestLine(row: v.InferOutput<typeof StoredStudent>): string {
    const request = row.returnRequest;
    if (request === undefined) return row.uuid;
    const { declined } = request;
    const state =
      declined !== undefined && declined.at >= request.at
        ? `отклонена ${new Date(declined.at).toISOString()}`
        : `ждёт с ${new Date(request.at).toISOString()}`;
    return `${row.uuid} · поток ${row.streamId} · ${state}`;
  }

  /** Открытые задачи вида просьбы; файл не по форме — сообщение и `undefined`. */
  private async openTasks(io: LapseScriptIo) {
    const data = await new JsonFile(join(this.dbDir, DATA_FILES.task)).read();
    if (!v.is(StoredTasks, data)) {
      io.error('Файл задач не найден или это не массив записей.');
      return undefined;
    }
    return data.filter((row) => row.status === 'open' && row.kind === KIND);
  }

  private async rollback(apply: boolean, io: LapseScriptIo): Promise<number> {
    const file = new JsonFile(join(this.dbDir, DATA_FILES.task));
    const data = await file.read();
    if (!v.is(StoredTasks, data)) {
      io.error('Файл задач не найден или это не массив записей.');
      return 1;
    }
    const open = data.filter(
      (row) => row.status === 'open' && row.kind === KIND,
    );
    io.log('Открытые задачи просьбы вернуться:');
    for (const row of open) io.log(`  ${row.uuid} · ${row.kind}`);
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
    await file.write(
      data.map((row) => (closing.has(row) ? LeaveReturn.closed(row, at) : row)),
    );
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

  /** Режим; незнакомый аргумент, `--apply` без отката — `undefined`. */
  private static parse(args: readonly string[]): LeaveReturnArgs | undefined {
    let rollback = false;
    let apply = false;
    for (const arg of args) {
      if (arg === '--rollback') rollback = true;
      else if (arg === '--apply') apply = true;
      else return undefined;
    }
    if (apply && !rollback) return undefined;
    return { rollback, apply };
  }
}

if (import.meta.main) {
  process.exit(
    await LeaveReturn.run(
      Bun.argv.slice(2),
      process.env.DB_DIR ?? 'data',
      consoleIo,
    ),
  );
}
