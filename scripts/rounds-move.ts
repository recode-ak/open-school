/**
 * rounds-move — разовый перенос прежних отзывов и анкет желающих в круги polis.
 * Уборка — D-DEBT-82.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/rounds-move.ts export <файл>
 *   DB_DIR=<каталог> bun run scripts/rounds-move.ts check|mark <файл> --polis <адрес>
 *
 *   export — читает `peer-review/campaigns.json`, `peer-review/reviews.json` и
 *            `questionnaires/questionnaires.json`, собирает файл для
 *            `from-school.ts` polis и печатает числа. Записей школы не меняет;
 *            готовый файл не перезаписывает.
 *   check  — файл тот же, что вышел бы сейчас, а каждый круг polis — тот же, что
 *            в файле: место, повод, вопросы, люди, слова и дни. Только читает.
 *   mark   — та же сверка и, по ответу «да», отметка о переносе
 *            `peer-review/rounds-moved.json`: без неё новая версия не стартует.
 *            Отметка стоит — ничего не меняет.
 *
 * `POLIS_URL` из окружения не берётся (D-OS-27): адрес называют сами.
 * Перенос берёт только закрытые окна: открытое, как и запись, которой polis не
 * примет, — отказ списком, и файла нет. Код 0 — шаг сошёлся. В выводе — числа, id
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
  type RoundsMoved,
  RoundsMovedMark,
  U7_SCHOOL_STATIC,
} from '@o-scl/assembly';
import { DerivedPolisIds } from '@o-scl/be-stream';
import { QuestionnairesModuleDef } from '@o-scl/domain/questionnaires/contract';
import { PolisLink } from './polis-link';
import { RoundsMoveCallLine } from './rounds-move/args';
import { MovedCheck } from './rounds-move/moved-check';
import { OldRecordFiles } from './rounds-move/old-records';
import { PolisRounds } from './rounds-move/polis-rounds';
import { PrivateFile } from './rounds-move/private-file';
import { RoundsExport } from './rounds-move/rounds-export';
import type {
  MovedFile,
  Refusal,
  RoundPlaces,
  RoundsMoveArgs,
  RoundsMovePorts,
} from './rounds-move/rounds-move.types';
import { TerminalIo } from './terminal-io';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

/** Разговор с оператором: числа, расхождения, вопрос перед записью. */
export class RoundsMoveRun {
  private readonly mark: RoundsMovedMark;

  private constructor(
    private readonly args: RoundsMoveArgs,
    private readonly dbDir: string,
    private readonly ports: RoundsMovePorts,
  ) {
    this.mark = new RoundsMovedMark(dbDir);
  }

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
      return await new RoundsMoveRun(call, dbDir, ports).step();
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
      polis: (url) =>
        new PolisLink(url, QuestionnairesModuleDef, 'rounds-move').call,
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

  private async step(): Promise<number> {
    const { args } = this;
    if (args.mode === 'export') return this.export(args.file);
    if (args.mode === 'check') {
      return (await this.checked(args.file, args.polisUrl)) ? 0 : 1;
    }
    return this.place(args.file, args.polisUrl);
  }

  private async export(path: string): Promise<number> {
    const { io } = this.ports;
    const made = await this.made();
    if (!made) return 1;
    const text = `${JSON.stringify(made.file, null, 1)}\n`;
    await new PrivateFile(path).write(text);
    for (const line of made.report()) io.log(line);
    io.log(`Файл: ${path}, права 600`);
    return 0;
  }

  /** Выгрузка из прежних файлов; есть отказы — они названы, и её нет. */
  private async made(): Promise<RoundsExport | undefined> {
    const { places, now } = this.ports;
    const { records, refusals } = await new OldRecordFiles(this.dbDir).read();
    const made = new RoundsExport(records, places, now());
    const all = [...refusals, ...made.refusals];
    if (all.length === 0) return made;
    const what = `Не переносится записей: ${all.length}. Файл не собран`;
    return this.refuse(what, all);
  }

  private async place(path: string, polisUrl: string): Promise<number> {
    const { io, now } = this.ports;
    if (await this.mark.read()) {
      io.log(`Отметка уже стоит, не меняю: ${this.mark.path}`);
      return 0;
    }
    const numbers = await this.checked(path, polisUrl);
    if (!numbers) return 1;
    if (!this.isAgreed('Поставить отметку о переносе? Бот остановлен?')) {
      return 1;
    }
    await this.mark.place({ at: now(), polisUrl, numbers });
    io.log(`Отметка стоит, новая версия запустится: ${this.mark.path}`);
    return 0;
  }

  /** Числа по polis; не сошлось — `undefined`, и сказано чем. */
  private async checked(
    path: string,
    polisUrl: string,
  ): Promise<RoundsMoved['numbers'] | undefined> {
    const { io, polis } = this.ports;
    const made = await this.made();
    if (!made) return undefined;
    // Файл правили или прежняя версия ещё писала: сверка по нему ничего не скажет
    if (!Bun.deepEquals(await RoundsMoveRun.fileOf(path), made.file, true)) {
      return this.refuse('файл не равен прежним записям, собери его заново');
    }
    const rounds = new PolisRounds(polis(polisUrl));
    const { problems, numbers } = await new MovedCheck(rounds).run(made.file);
    io.log(`В polis перенесённых кругов: ${numbers.rounds}`);
    io.log(
      `Отзывов: ${numbers.reviews}, анкет: ${numbers.questionnaires}, ответов в анкетах: ${numbers.answers}`,
    );
    if (problems.length > 0) {
      const what = `polis не совпал с файлом (${problems.length}):`;
      return this.refuse(what, problems);
    }
    io.log('Расхождений: 0');
    return numbers;
  }

  /** Текст ошибки разбора не выносится: в нём — слова людей. */
  private static async fileOf(path: string): Promise<MovedFile> {
    const file = Bun.file(path);
    if (!(await file.exists())) throw new Error(`файла нет: ${path}`);
    return file.json().catch(() => {
      throw new Error(`файл не разобран: ${path}`);
    });
  }

  private isAgreed(question: string): boolean {
    const { io } = this.ports;
    const answer = io.prompt(`${question} Напиши «${YES}»: `);
    if (answer?.trim().toLowerCase() === YES) return true;
    io.log('Ничего не записано.');
    return false;
  }

  private refuse(what: string, lines: readonly Refusal[] = []): undefined {
    const { io } = this.ports;
    io.error(what);
    for (const { id, why } of lines) io.error(`  ${id} — ${why}`);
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
