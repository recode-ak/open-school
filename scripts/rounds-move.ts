/**
 * rounds-move — разовый перенос прежних отзывов и анкет желающих в круги polis.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/rounds-move.ts export <файл>
 *
 *   export — читает `peer-review/campaigns.json`, `peer-review/reviews.json` и
 *            `questionnaires/questionnaires.json`, собирает файл для
 *            `from-school.ts` polis и печатает числа. Записей школы не меняет;
 *            готовый файл не перезаписывает.
 *
 * Перенос берёт только закрытые окна: открытое, как и запись, которой polis не
 * примет, — отказ списком, и файла нет. Код 0 — файл собран. В выводе — числа, id
 * и имена полей; в файле — id людей и их слова: права 600, в репо и наружу не
 * выносить, удалить в день переноса, когда сверка сошлась. Запуск убили — рядом
 * остался `<файл>.part` с теми же словами: его уберёт повтор или рука.
 *
 * ⚠️ Живые данные — только с «да» Нурболата, бот остановлен. Образец файла —
 * `rounds-move/rounds.example.json`, люди в нём вымышлены.
 */
import {
  CourseRoundIds,
  ReviewRoundIds,
  U7_SCHOOL_STATIC,
} from '@o-scl/assembly';
import { DerivedPolisIds } from '@o-scl/be-stream';
import { RoundsMoveCallLine } from './rounds-move/args';
import { OldRecordFiles } from './rounds-move/old-records';
import { PrivateFile } from './rounds-move/private-file';
import { RoundsExport } from './rounds-move/rounds-export';
import type {
  RoundPlaces,
  RoundsMovePorts,
} from './rounds-move/rounds-move.types';
import { TerminalIo } from './terminal-io';

/** Разговор с оператором: собрать файл, назвать числа или отказы. */
export class RoundsMoveRun {
  private constructor(
    private readonly file: string,
    private readonly dbDir: string,
    private readonly ports: RoundsMovePorts,
  ) {}

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    dbDir: string | undefined,
    ports: RoundsMovePorts,
  ): Promise<number> {
    const { io } = ports;
    const call = new RoundsMoveCallLine(args).parsed();
    if (call === undefined || !dbDir) {
      io.error(dbDir ? RoundsMoveCallLine.USAGE : 'DB_DIR обязателен');
      return 1;
    }
    try {
      return await new RoundsMoveRun(call.file, dbDir, ports).export();
    } catch (error) {
      io.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }

  /** Порты запуска из терминала. */
  static terminalPorts(): RoundsMovePorts {
    const { id } = U7_SCHOOL_STATIC.polis;
    return {
      io: new TerminalIo(),
      now: Date.now,
      places: RoundsMoveRun.placesOf(id),
    };
  }

  /** id — теми же классами, что у новых кругов: повтор попадёт в тот же круг. */
  static placesOf(schoolPolisId: string): RoundPlaces {
    return {
      schoolPolisId,
      polisOf: (streamId) =>
        new DerivedPolisIds(schoolPolisId, streamId).polisId,
      reviewIds: (key) => new ReviewRoundIds(key),
      courseIds: (questionnaireId) => CourseRoundIds.moved(questionnaireId),
    };
  }

  private async export(): Promise<number> {
    const { io, places, now } = this.ports;
    const { records, refusals } = await new OldRecordFiles(this.dbDir).read();
    const made = new RoundsExport(records, places, now());
    const all = [...refusals, ...made.refusals];
    if (all.length > 0) {
      io.error(`Не переносится записей: ${all.length}. Файл не собран`);
      for (const { id, why } of all) io.error(`  ${id} — ${why}`);
      return 1;
    }
    const text = `${JSON.stringify(made.file, null, 1)}\n`;
    await new PrivateFile(this.file).write(text);
    for (const line of made.report()) io.log(line);
    io.log(`Файл: ${this.file}, права 600`);
    return 0;
  }
}

if (import.meta.main) {
  process.exit(
    await RoundsMoveRun.run(
      process.argv.slice(2),
      process.env.DB_DIR,
      RoundsMoveRun.terminalPorts(),
    ),
  );
}
