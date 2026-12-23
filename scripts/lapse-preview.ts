/**
 * lapse-preview — список молчащих учащихся: кому и когда обход пришлёт
 * предупреждение о записи «перестал учиться» и когда её сделает, если учёба
 * так и будет стоять. Строка проверки выпуска Т3 Ф5 (решение по каждому — до
 * выкатки).
 *
 * Только чтение: каталог `DB_DIR` (по умолчанию `data`), репозитории потоков,
 * записей и пользователей без записи; факты — `StudentIdleFacts`, прогноз —
 * `StudentAr.lapseOutlook` (то же правило, что у обхода). В списке —
 * учащиеся идущих потоков с простоем не меньше срока потока − 4 дня.
 *
 * Люди — из сервиса по `USERS_URL`, без него — из файла каталога.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/lapse-preview.ts [--at <ISO>]
 *
 * `--at` — момент расчёта (день выкатки), по умолчанию — сейчас. Даты — по
 * зоне школы.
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
import { StudentIdleFacts } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import type { Timestamp } from 'dmg-core';
import type { LapseRow, LapseScriptIo } from './lapse.types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Запас до срока: запись — не раньше чем через 4 дня после предупреждения. */
const LEAD_DAYS = 4;

/** Имя, когда профиль не найден. */
const NO_NAME = 'Студент';

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/**
 * Список молчащих над каталогом данных: читает потоки, записи и профили,
 * спрашивает прогноз у записи; ничего не пишет.
 */
export class LapsePreview {
  private constructor(
    private readonly dbDir: string,
    private readonly people: SchoolPeople,
  ) {}

  /** `usersUrl` — адрес сервиса людей (`USERS_URL`); нет — файл каталога. */
  static of(dbDir: string, usersUrl: string | undefined): LapsePreview {
    const source = usersSource(dbDir, usersUrl);
    return new LapsePreview(dbDir, new SchoolPeople(source, 'development'));
  }

  /**
   * Запуск из терминала: `--at <ISO>` или сейчас; таблица в вывод, код 0;
   * неверный момент или негодный каталог (`DataDirGuard`) — сообщение и код 1.
   */
  static async run(
    args: readonly string[],
    dbDir: string,
    usersUrl: string | undefined,
    io: LapseScriptIo,
  ): Promise<number> {
    const at = LapsePreview.moment(args);
    if (at === undefined) {
      io.error('--at — момент ISO, например 2027-01-15T12:00:00Z');
      return 1;
    }
    try {
      await new DataDirGuard(
        dbDir,
        'development',
        usersSource(dbDir, usersUrl),
      ).ensureReady();
      const rows = await LapsePreview.of(dbDir, usersUrl).rows(at);
      const zone = LocalZone.of(U7_SCHOOL_STATIC.timeZone);
      for (const line of LapsePreview.render(rows, at, zone)) io.log(line);
      return 0;
    } catch (error) {
      io.error(`Данные не прочитаны: ${String(error)}`);
      return 1;
    }
  }

  /** Строки списка на момент `at`, по дате записи. */
  async rows(at: Timestamp): Promise<LapseRow[]> {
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
    const rows: LapseRow[] = [];
    for (const student of students) {
      const { streamId, userId } = student.view();
      const stream = streams.get(streamId);
      const facts = StudentIdleFacts.of(stream, student);
      const outlook = student.lapseOutlook(at, facts);
      const days = student.inactiveDays(at);
      if (stream === undefined || outlook === undefined) continue;
      if (days < facts.idleTermDays - LEAD_DAYS) continue;
      rows.push({
        streamTitle: stream.view().title,
        name: names.get(userId) ?? NO_NAME,
        days,
        term: facts.idleTermDays,
        ...outlook,
        // Обход — раз в сутки: ближайший после `at` моложе суток
        firstSweep: !outlook.warned && outlook.warnAt < at + DAY_MS,
      });
    }
    return rows.sort((a, b) => a.recordAt - b.recordAt);
  }

  /** Таблица для координатора: шапка, строки, итог. */
  static render(
    rows: readonly LapseRow[],
    at: Timestamp,
    zone: LocalZone,
  ): string[] {
    const when = (t: Timestamp) =>
      `${zone.formatDate(t)} ${zone.formatTime(t)}`;
    const lines = [
      `Молчащие на ${when(at)} (простой ≥ срок − ${LEAD_DAYS} дн.); личные данные — только координатору.`,
    ];
    for (const row of rows) {
      const warn = row.warned
        ? 'предупреждение было'
        : row.firstSweep
          ? 'предупреждение — на первом обходе'
          : 'предупреждение';
      lines.push(
        `«${row.streamTitle}» · ${row.name} · ${row.days} дн. при сроке ${row.term} · ${warn} ${when(row.warnAt)} · запись ${when(row.recordAt)}`,
      );
    }
    lines.push(`Всего: ${rows.length}`);
    return lines;
  }

  /** Момент расчёта из аргументов: `--at <ISO>`, нет — сейчас; неверный — `undefined`. */
  private static moment(args: readonly string[]): Timestamp | undefined {
    const index = args.indexOf('--at');
    if (index === -1) return Date.now();
    const at = Date.parse(args[index + 1] ?? '');
    return Number.isNaN(at) ? undefined : at;
  }
}

if (import.meta.main) {
  process.exit(
    await LapsePreview.run(
      Bun.argv.slice(2),
      process.env.DB_DIR ?? 'data',
      process.env.USERS_URL,
      consoleIo,
    ),
  );
}
