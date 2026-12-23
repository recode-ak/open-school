/**
 * pause-preview — строки проверки выпуска «Паузы в учёбе», два режима.
 *
 * Выпуск (по умолчанию): учащиеся, кому ближайший обход откроет дело «Учёба
 * стоит» (`StudentAr.stalledSweep` — то же правило, что у обхода: порог 3
 * дня, счёт в момент обхода). Список — число, которое увидят ментор и
 * координатор в первую ночь.
 *
 * Откат (`--rollback`): учащиеся с паузой в простое — идущей или кончившейся
 * сроком, занятий после неё не было. Прежний код (`v0.28.0`) историю пауз
 * при первой записи стирает у всех записей файла и считает дни без вычета
 * пауз; список говорит, что пришлёт его первый обход (`PriorSweep`) и когда
 * запишет «перестал учиться». Снять до отката, до первой записи прежнего
 * кода; на остановленном боте (запись могла измениться между чтениями).
 *
 * Только чтение: каталог `DB_DIR` (по умолчанию `data`), репозитории
 * потоков, записей и пользователей без записи; цепочка простоя — сырым
 * чтением `streams/students.json` (не `snapshot()`). Зона дат — зона школы
 * (`U7_SCHOOL_STATIC.timeZone`).
 *
 * Люди — из сервиса по `USERS_URL`, без него — из файла каталога.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/pause-preview.ts [--rollback] [--at <ISO>]
 *
 * `--at` — момент расчёта (момент выкатки), по умолчанию — сейчас. Неверный
 * `--at` или незнакомый аргумент — код 1.
 *
 * ⚠️ Вывод несёт личные данные (имена): только координатору, в общие каналы
 * не вставлять. На живых данных — только с разрешения Нурболата.
 */
import { join } from 'node:path';
import {
  DATA_FILES,
  DataDirGuard,
  SchoolPeople,
  U7_SCHOOL_STATIC,
  usersSource,
} from '@o-scl/assembly';
import { StreamJsonRepo, StudentJsonRepo } from '@o-scl/be-stream';
import { SchoolDay, StudentIdleFacts } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import type { Timestamp } from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import type { LapseScriptIo } from './lapse.types';
import type {
  PauseKind,
  PriorChain,
  PriorSend,
  ReleaseRow,
  RollbackRow,
} from './pause-preview.types';
import { PriorSweep } from './prior-sweep';

/** Имя, когда профиль не найден. */
const NO_NAME = 'Студент';

/** Что пришлёт прежний обход — словами для координатора. */
const SEND_TEXTS: Record<PriorSend, string> = {
  stalled: '«Учёба стоит»',
  idle: '«не занимается»',
  lapseWarning: '«скоро запишем»',
  lapseReported: 'ментору о записи',
  record: 'запись «перестал учиться»',
};

/** Запись студента на диске — только цепочка простоя; прочее не читается. */
const StoredRecord = v.looseObject({
  uuid: v.string(),
  notices: v.optional(
    v.array(v.looseObject({ kind: v.string(), sentAt: v.number() })),
  ),
  mentorKeep: v.optional(
    v.looseObject({ at: v.number(), until: v.optional(v.number()) }),
  ),
  lapseWarnings: v.optional(
    v.looseObject({ studentAt: v.number(), mentorAt: v.optional(v.number()) }),
  ),
});
const StoredRecords = v.array(StoredRecord);

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/**
 * Проверка выпуска «Паузы в учёбе» над каталогом данных: читает потоки,
 * записи и профили; ничего не пишет.
 */
export class PausePreview {
  private constructor(
    private readonly dbDir: string,
    private readonly people: SchoolPeople,
  ) {}

  /** `usersUrl` — адрес сервиса людей (`USERS_URL`); нет — файл каталога. */
  static of(dbDir: string, usersUrl: string | undefined): PausePreview {
    const source = usersSource(dbDir, usersUrl);
    return new PausePreview(dbDir, new SchoolPeople(source, 'development'));
  }

  /**
   * Запуск из терминала: `[--rollback] [--at <ISO>]`; таблица в вывод, код 0;
   * неверный момент, незнакомый аргумент или негодный каталог (`DataDirGuard`) —
   * сообщение и код 1.
   */
  static async run(
    args: readonly string[],
    dbDir: string,
    usersUrl: string | undefined,
    io: LapseScriptIo,
  ): Promise<number> {
    const parsed = PausePreview.parse(args);
    if (parsed === undefined) {
      io.error(
        'Аргументы: [--rollback] [--at <ISO>], например --at 2027-01-15T12:00:00Z',
      );
      return 1;
    }
    const { rollback, at } = parsed;
    const zone = LocalZone.of(U7_SCHOOL_STATIC.timeZone);
    try {
      await new DataDirGuard(
        dbDir,
        'development',
        usersSource(dbDir, usersUrl),
      ).ensureReady();
      const preview = PausePreview.of(dbDir, usersUrl);
      const lines = rollback
        ? PausePreview.renderRollback(await preview.rollbackRows(at), at, zone)
        : PausePreview.renderRelease(await preview.releaseRows(at), zone);
      for (const line of lines) io.log(line);
      return 0;
    } catch (error) {
      io.error(`Данные не прочитаны: ${String(error)}`);
      return 1;
    }
  }

  /** Выпуск: у кого ближайший обход откроет «Учёба стоит», по убыванию дней. */
  async releaseRows(at: Timestamp): Promise<ReleaseRow[]> {
    const { students, streams, names } = await this.load();
    const rows: ReleaseRow[] = [];
    for (const student of students) {
      const { streamId, userId } = student.view();
      const stream = streams.get(streamId);
      const sweep = student.stalledSweep(
        at,
        StudentIdleFacts.of(stream, student),
      );
      if (stream === undefined || sweep === undefined) continue;
      rows.push({
        streamTitle: stream.view().title,
        name: names.get(userId) ?? NO_NAME,
        ...sweep,
      });
    }
    return rows.sort((a, b) => b.days - a.days);
  }

  /** Откат: у кого пауза в простое и что пришлёт им прежний обход; по дате записи. */
  async rollbackRows(at: Timestamp): Promise<RollbackRow[]> {
    const { students, streams, names } = await this.load();
    const chains = await this.chains();
    const day = new SchoolDay(LocalZone.of(U7_SCHOOL_STATIC.timeZone));
    const rows: RollbackRow[] = [];
    for (const student of students) {
      const view = student.view();
      const stream = streams.get(view.streamId);
      const current = student.pauseAt(at);
      const pause = current ?? student.pauseInIdle(at);
      if (stream === undefined || pause === undefined) continue;
      const facts = StudentIdleFacts.of(stream, student);
      const since = student.idleSince();
      const night = PriorSweep.of({
        goes:
          view.status === 'active' &&
          facts.streamRunning &&
          !facts.awaitsOutcome,
        ...(since === undefined ? {} : { since }),
        enrolledAt: view.enrolledAt,
        termDays: facts.idleTermDays,
        chain: chains.get(student.uuid) ?? { notices: [] },
      }).firstNight(at);
      const kind: PauseKind = current === undefined ? 'term' : 'current';
      rows.push({
        streamTitle: stream.view().title,
        name: names.get(view.userId) ?? NO_NAME,
        pause: kind,
        lastDay: day.lastDayBefore(pause.until),
        mentorTold: pause.mentorToldUntil !== undefined,
        days: night.days,
        sends: night.sends,
        ...(night.recordAt === undefined ? {} : { recordAt: night.recordAt }),
      });
    }
    return rows.sort(PausePreview.byRecord);
  }

  /** Таблица выпуска для координатора: шапка, строки, итог. */
  static renderRelease(rows: readonly ReleaseRow[], zone: LocalZone): string[] {
    const when = PausePreview.when(zone);
    // Момент обхода — из правила нового кода (`stalledSweep`), не из
    // константы прежнего; нет строк — обхода с делом нет
    const first = rows[0];
    const sweep =
      first === undefined ? 'никому' : `обход ${when(first.sweepAt)}`;
    const lines = [
      `«Учёба стоит» в первую ночь — ${sweep}; личные данные — только координатору.`,
    ];
    for (const row of rows) {
      lines.push(`«${row.streamTitle}» · ${row.name} · ${row.days} дн.`);
    }
    lines.push(`Всего: ${rows.length}`);
    return lines;
  }

  /** Таблица отката для координатора: шапка, строки, итог. */
  static renderRollback(
    rows: readonly RollbackRow[],
    at: Timestamp,
    zone: LocalZone,
  ): string[] {
    const when = PausePreview.when(zone);
    const lines = [
      `Паузы перед откатом на ${when(at)}: что пришлёт прежний обход в первую ночь ${when(PriorSweep.sweepAfter(at))}; личные данные — только координатору.`,
    ];
    for (const row of rows) {
      const pause =
        row.pause === 'current'
          ? `пауза идёт, последний день ${row.lastDay}`
          : `пауза кончилась сроком, последний день ${row.lastDay}`;
      const told = `ментору сообщено: ${row.mentorTold ? 'да' : 'нет'}`;
      const sends =
        row.sends.length === 0
          ? 'ничего'
          : row.sends.map((send) => SEND_TEXTS[send]).join(', ');
      const record =
        row.recordAt === undefined ? '' : ` · запись ${when(row.recordAt)}`;
      lines.push(
        `«${row.streamTitle}» · ${row.name} · ${pause} · ${told} · по прежнему правилу ${row.days} дн. · пришлёт: ${sends}${record}`,
      );
    }
    lines.push(`Всего: ${rows.length}`);
    return lines;
  }

  /** Дата и время по зоне школы. */
  private static when(zone: LocalZone): (t: Timestamp) => string {
    return (t) => `${zone.formatDate(t)} ${zone.formatTime(t)}`;
  }

  /** Порядок отката: по дате записи (без неё — в конец), при равной — по убыванию дней. */
  private static byRecord(a: RollbackRow, b: RollbackRow): number {
    const left = a.recordAt ?? Number.POSITIVE_INFINITY;
    const right = b.recordAt ?? Number.POSITIVE_INFINITY;
    if (left !== right) return left < right ? -1 : 1;
    return b.days - a.days;
  }

  /** Режим и момент из аргументов; незнакомый аргумент или неверный `--at` — `undefined`. */
  private static parse(
    args: readonly string[],
  ): { rollback: boolean; at: Timestamp } | undefined {
    let rollback = false;
    let at: Timestamp = Date.now();
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--rollback') rollback = true;
      else if (arg === '--at') {
        at = Date.parse(args[++i] ?? '');
        if (Number.isNaN(at)) return undefined;
      } else return undefined;
    }
    return { rollback, at };
  }

  /** Учащиеся, их потоки и имена профилей. */
  private async load() {
    const students = await new StudentJsonRepo(
      join(this.dbDir, DATA_FILES.student),
    ).findStudying();
    const streamIds = [...new Set(students.map((s) => s.view().streamId))];
    const streams = new Map(
      (
        await new StreamJsonRepo(join(this.dbDir, DATA_FILES.stream)).findByIds(
          streamIds,
        )
      ).map((stream) => [stream.uuid, stream]),
    );
    const userIds = [...new Set(students.map((s) => s.view().userId))];
    const { users } = await this.people.byIds(userIds);
    const names = new Map(users.map((user) => [user.uuid, user.name]));
    return { students, streams, names };
  }

  /** Цепочки простоя с диска по `uuid` записи — сырым чтением файла студентов. */
  private async chains(): Promise<Map<string, PriorChain>> {
    const data = await new JsonFile(
      join(this.dbDir, DATA_FILES.student),
    ).read();
    const chains = new Map<string, PriorChain>();
    if (!v.is(StoredRecords, data)) {
      throw new Error('файл студентов не разбирается схемой цепочки простоя');
    }
    for (const record of data) {
      chains.set(record.uuid, {
        notices: record.notices ?? [],
        ...(record.mentorKeep === undefined
          ? {}
          : { mentorKeep: record.mentorKeep }),
        ...(record.lapseWarnings === undefined
          ? {}
          : { lapseWarnings: record.lapseWarnings }),
      });
    }
    return chains;
  }
}

if (import.meta.main) {
  process.exit(
    await PausePreview.run(
      Bun.argv.slice(2),
      process.env.DB_DIR ?? 'data',
      process.env.USERS_URL,
      consoleIo,
    ),
  );
}
