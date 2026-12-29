/**
 * streams-switch — переход потоков на половины (полис потока — в polis, школьное —
 * в `stream-records.json` и `student-records.json`) и откат на `v0.35.0`.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/streams-switch.ts --polis <адрес> --school <uuid> [--write [--again]]
 *   DB_DIR=<каталог> bun run scripts/streams-switch.ts back --polis <адрес> --school <uuid> [--write]
 *   DB_DIR=<каталог> bun run scripts/streams-switch.ts windows --polis <адрес> --school <uuid>
 *
 * Без `--write` — отчёт: что изменится и что мешает; каталог не меняется. С ним —
 * тот же отчёт, вопрос, сбор заново и запись, если ничего не изменилось. Помеха —
 * файлов не появляется. Оборвалось — запусти то же ещё раз.
 *
 * - Переход: polis догнал школу (`polis-past.ts` — 0 шагов), половины прочитаны
 *   репозиториями новой версии и сошлись с прежними записями. Прежние файлы не
 *   меняет. Половины уже лежат — собирает заново и сравнивает с ними. `--again` —
 *   после отката.
 * - `back`: прежние файлы из половин и polis. Что было в них и половины — рядом,
 *   с меткой времени. Чего `v0.35.0` не знает, теряется: `docs/guides/ops/data.md`.
 *   После перехода писала `v0.35.0` или учёба уже перенесена в polis — отказ.
 * - `windows`: сколько окон отзывов откроет первый прогон; после перехода, до
 *   запуска бота.
 *
 * `POLIS_URL` из окружения не берётся (D-OS-27). В polis ничего не пишет. В выводе —
 * uuid, без имён. Уборка — D-DEBT-64.
 *
 * ⚠️ На живых данных `--write` — только с «да» Нурболата, при остановленном боте и
 * после `bun run backup`. Порядок — `docs/guides/ops/data.md`.
 */
import { isDeepStrictEqual } from 'node:util';
import { ConsoleLogger, polisSource, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { PolisSwitch } from '@o-scl/be-stream';
import { LocalZone } from '@o-scl/kernel';
import { ScriptApp } from './_app';
import { warnOnlyLogger } from './_course-client';
import { LivePast } from './polis-past/live-past';
import { PolisLink } from './polis-past/polis-link';
import { SwitchBack } from './streams-switch/back';
import { SwitchCall } from './streams-switch/call';
import { SwitchFiles } from './streams-switch/files';
import { SwitchForward } from './streams-switch/forward';
import { PolisLag } from './streams-switch/lag';
import type {
  SwitchArgs,
  SwitchMove,
  SwitchPorts,
} from './streams-switch/streams-switch.types';
import { SwitchWindows } from './streams-switch/windows';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

/** Разговор с оператором: отчёт, вопрос, запись, проверка. */
export class StreamsSwitch {
  private constructor(
    private readonly dbDir: string,
    private readonly args: SwitchArgs,
    private readonly ports: SwitchPorts,
  ) {}

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    dbDir: string | undefined,
    ports: SwitchPorts,
  ): Promise<number> {
    const { io } = ports;
    const call = new SwitchCall(args).parsed();
    if (call === undefined || !dbDir) {
      io.error(dbDir ? SwitchCall.USAGE : 'DB_DIR обязателен');
      return 1;
    }
    try {
      const it = new StreamsSwitch(dbDir, call, ports);
      if (call.mode === 'windows') return await it.windows();
      return await it.move(await it.moveOf(call.mode === 'back'));
    } catch (error) {
      io.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }

  /** Порты запуска из терминала. */
  static terminalPorts(): SwitchPorts {
    return {
      ...LivePast.terminalPorts(),
      open: (dbDir, url, schoolPolisId) =>
        ScriptApp.create({
          dbDir,
          logger: warnOnlyLogger,
          openPolis: polisSource(url),
          ...(schoolPolisId !== undefined && { schoolPolisId }),
        }),
    };
  }

  private async moveOf(isBack: boolean): Promise<SwitchMove> {
    const { dbDir, args, ports } = this;
    const { again, polisUrl, schoolPolisId } = args;
    const app = await ports.open(dbDir, polisUrl);
    const files = new SwitchFiles(dbDir);
    const halves = new PolisSwitch({
      reader: new PolisLink(app, ports.wait).reader(schoolPolisId),
      schoolPolisId,
      zone: LocalZone.of(U7_SCHOOL_STATIC.timeZone),
      logger: new ConsoleLogger(),
    });
    const lag = new PolisLag(dbDir, args, ports);
    return isBack
      ? new SwitchBack(files, halves, lag, ports.now)
      : new SwitchForward(files, halves, lag, again);
  }

  private async move(move: SwitchMove): Promise<number> {
    const { io } = this.ports;
    const draft = await move.collect();
    for (const line of draft.lines) io.log(line);
    if (draft.problems.length > 0 || draft.files === undefined) {
      return this.refuse('Есть помехи, ничего не записано', draft.problems);
    }
    if (draft.isDone) {
      io.log('Переход уже сделан: половины те же, что собрались бы сейчас.');
      return 0;
    }
    if (!this.args.write) {
      io.log('Помех нет, ничего не записано. Записать — то же с --write.');
      return 0;
    }
    const question = `${move.question} Каталог ${this.dbDir}. Бот остановлен, копия снята? Напиши «${YES}»: `;
    if (io.prompt(question)?.trim().toLowerCase() !== YES) {
      io.log('Ничего не записано.');
      return 1;
    }
    const again = await move.collect();
    if (!isDeepStrictEqual(again, draft)) {
      return this.refuse(
        'Собранное изменилось, пока ждали ответа, — ничего не записано. Бот точно остановлен?',
        again.problems,
      );
    }
    await move.write(draft.files);
    const wrong = await move.verify(draft.files);
    if (wrong.length > 0) {
      return this.refuse('Записано не то — бота не запускать', wrong);
    }
    io.log(move.done);
    return 0;
  }

  private async windows(): Promise<number> {
    const { dbDir, ports, args } = this;
    const { kind } = await new SwitchFiles(dbDir).stage();
    if (kind !== 'new') {
      return this.refuse('Считать не по чему', ['сначала переход']);
    }
    // Половины другие — первый прогон откроет не то, что посчитано по ним.
    const { problems } = await (await this.moveOf(false)).collect();
    if (problems.length > 0) return this.refuse('Считать не по чему', problems);
    const app = await ports.open(dbDir, args.polisUrl, args.schoolPolisId);
    const lines = await new SwitchWindows(dbDir, app).lines(ports.now());
    for (const line of lines) ports.io.log(line);
    return 0;
  }

  private refuse(title: string, problems: readonly string[]): number {
    const { io } = this.ports;
    io.error(`${title}:`);
    for (const problem of problems) io.error(`  ${problem}`);
    return 1;
  }
}

if (import.meta.main) {
  process.exit(
    await StreamsSwitch.run(
      Bun.argv.slice(2),
      process.env.DB_DIR,
      StreamsSwitch.terminalPorts(),
    ),
  );
}
