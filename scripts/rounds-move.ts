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
 *            Отметка стоит — только сверка: прежняя версия могла после неё писать.
 *
 * Назад, на прежнюю версию:
 *   DB_DIR=<каталог> bun run scripts/rounds-move.ts plan|unmark --polis <адрес>
 *   DB_DIR=<каталог> bun run scripts/rounds-move.ts back --polis <адрес> --write [--finished <N>]
 *
 *   plan   — что возврат потеряет: новые круги, ответы в них, желания, дела.
 *            Только читает. Открыто прежнее окно — отказ.
 *   back   — по ответу «да» закрывает круги новой версии и решает желания,
 *            которые их ждут; людям не пишет. Перенесённых касались — отказ.
 *            `--finished` — сколько законченных ответов останется только в polis.
 *   unmark — новых открытых кругов, их дел и перенесённых в polis уже нет:
 *            по ответу «да» снимает отметку. Прежних записей не читает.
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
import { join } from 'node:path';
import {
  CourseRoundIds,
  DATA_FILES,
  ReviewRoundIds,
  type RoundsMoved,
  RoundsMovedMark,
  U7_SCHOOL_STATIC,
} from '@o-scl/assembly';
import { DerivedPolisIds } from '@o-scl/be-stream';
import { WishJsonRepo } from '@o-scl/be-wish';
import { QuestionnairesModuleDef } from '@o-scl/domain/questionnaires/contract';
import { PolisLink } from './polis-link';
import { RoundsMoveCallLine } from './rounds-move/args';
import { MovedCheck } from './rounds-move/moved-check';
import { OldRecordFiles } from './rounds-move/old-records';
import { PolisRounds } from './rounds-move/polis-rounds';
import { PrivateFile } from './rounds-move/private-file';
import { ReturnStep } from './rounds-move/return-step';
import { RoundsExport } from './rounds-move/rounds-export';
import type {
  MovedFile,
  RoundPlaces,
  RoundsMoveArgs,
  RoundsMovePorts,
} from './rounds-move/rounds-move.types';
import { StepTalk } from './rounds-move/step-talk';
import { WaitingWishes } from './rounds-move/waiting-wishes';
import { TerminalIo } from './terminal-io';

const STALE_MARK =
  'Отметка стоит, а сверка не сошлась. Новая версия ещё не работала — не запускать её: остановить бота, отменить перенос в polis, снять отметку (unmark) и начать с выгрузки. Уже работала — разошлось то, что сделали люди: отметку не трогать';

/** Один шаг переноса или возврата над каталогом данных. */
export class RoundsMoveRun {
  private readonly mark: RoundsMovedMark;
  private readonly talk: StepTalk;

  private constructor(
    private readonly args: RoundsMoveArgs,
    private readonly dbDir: string,
    private readonly ports: RoundsMovePorts,
  ) {
    this.mark = new RoundsMovedMark(dbDir);
    this.talk = new StepTalk(ports.io);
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
    const { dbDir, mark, ports, talk } = this;
    const moved = await mark.read();
    // Иначе шаг судил бы о другом polis, а возврат закрыл бы его круги
    if (moved && moved.polisUrl !== args.polisUrl) {
      talk.refuse(`Переносили в другой polis: ${moved.polisUrl}`);
      return 1;
    }
    if ('file' in args) {
      const { file, polisUrl } = args;
      if (args.mode === 'mark') return this.place(file, polisUrl, moved);
      return (await this.checked(file, polisUrl)) ? 0 : 1;
    }
    // `unmark` прежних записей не ждёт: окно, которое прежняя версия открыла
    // после отметки, держало бы возврат, а с ним и её саму
    const made = args.mode === 'unmark' ? undefined : await this.made();
    if (!made && args.mode !== 'unmark') return 1;
    const place = { dbDir, mark, moved, made };
    return new ReturnStep(args, place, ports, talk).run();
  }

  private async export(path: string): Promise<number> {
    const { io } = this.ports;
    const made = await this.made();
    if (!made) return 1;
    const text = `${JSON.stringify(made.file, null, 1)}\n`;
    await new PrivateFile(path).write(text);
    for (const line of made.report()) io.log(line);
    io.log(await this.waiting(made.file));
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
    return this.talk.refuse(what, all);
  }

  /** Желания, которые решит первый же запуск новой версии. */
  private async waiting(file: MovedFile): Promise<string> {
    const wishes = new WishJsonRepo(join(this.dbDir, DATA_FILES.wish));
    const { finished, abandoned } = await new WaitingWishes(wishes).ended(file);
    return `Ждущих желаний с кончившейся анкетой: законченных — ${finished}, прерванных — ${abandoned}`;
  }

  private async place(
    path: string,
    polisUrl: string,
    moved: RoundsMoved | undefined,
  ): Promise<number> {
    const { io, now } = this.ports;
    const numbers = await this.checked(path, polisUrl);
    if (!numbers) {
      if (moved) this.talk.refuse(STALE_MARK);
      return 1;
    }
    if (moved) {
      io.log(`Отметка уже стоит, и всё с ней сходится: ${this.mark.path}`);
      return 0;
    }
    if (!this.talk.isAgreed('Поставить отметку о переносе? Бот остановлен?')) {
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
      return this.talk.refuse(
        'файл не равен прежним записям, собери его заново',
      );
    }
    const rounds = new PolisRounds(polis(polisUrl));
    const check = await new MovedCheck(rounds).run(made.file);
    const { problems, numbers } = check;
    io.log(`В polis перенесённых кругов: ${numbers.rounds}`);
    io.log(
      `Отзывов: ${numbers.reviews}, анкет: ${numbers.questionnaires}, ответов в анкетах: ${numbers.answers}`,
    );
    io.log(`Персональных: ${check.personal}`);
    io.log(await this.waiting(made.file));
    if (problems.length > 0) {
      const what = `polis не совпал с файлом (${problems.length}):`;
      return this.talk.refuse(what, problems);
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
