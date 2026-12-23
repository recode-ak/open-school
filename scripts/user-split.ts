/**
 * user-split — перенос записей людей для выпуска, который прежних не принимает:
 * роли и личка — из `users/users.json` к участникам в `members/members.json`,
 * `ADMIN` становится `MODERATOR`. И обратно — для отката с него. Сам перенос, помехи и сверка — `UserSplit` сборки.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/user-split.ts                      # предпросмотр
 *   DB_DIR=<каталог> bun run scripts/user-split.ts --apply              # перенос
 *   DB_DIR=<каталог> bun run scripts/user-split.ts --rollback           # предпросмотр обратного
 *   DB_DIR=<каталог> bun run scripts/user-split.ts --rollback --apply   # обратный перенос
 *   DB_DIR=<каталог> bun run scripts/user-split.ts --check [<снимок>]   # сверка
 *
 * Без `--apply` только читает. С ним — предпросмотр, вопрос, запись на ответ «да»
 * и сверка с диска. Код 0 — помех нет, сошлось или нечего делать. `DB_DIR`
 * обязателен: умолчание `data` писало бы в живое. В выводе — числа и uuid.
 *
 * ⚠️ На живых данных — только с «да» Нурболата, при остановленном боте и после
 * снимка: порядок — `docs/guides/ops/user-split.md`.
 */
import { resolve } from 'node:path';
import {
  DATA_FILES,
  type SplitDirection,
  type SplitIssue,
  type SplitOutcome,
  type SplitPreview,
  type SplitSummary,
  UserSplit,
} from '@o-scl/assembly';
import { NUR_UUID } from './_app';
import type { LapseScriptIo } from './lapse.types';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

const GUIDE = 'docs/guides/ops/user-split.md';

const USAGE = `Не понимаю вызов. Можно: без флагов, --apply, --rollback, --rollback --apply, --check [<каталог снимка>]. Порядок — ${GUIDE}`;

const TITLES: Readonly<Record<SplitDirection, string>> = {
  forward: 'Перенос: роли и личка — из записей людей к участникам',
  back: 'Обратный перенос: роли и личка — от участников в записи людей',
};

const NOTHING: Readonly<Record<SplitDirection, string>> = {
  forward:
    'Переносить нечего: записи уже нового вида. Те ли в них права и личка — --check <снимок>',
  back: 'Возвращать нечего: записи прежнего вида',
};

/** Что просят: перенос в сторону `direction` или сверка. */
type SplitCall =
  | {
      readonly kind: 'move';
      readonly direction: SplitDirection;
      readonly write: boolean;
    }
  | { readonly kind: 'check'; readonly snapshot?: string };

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/** Разговор с оператором вокруг `UserSplit`: вызов, предпросмотр, вопрос, итог. */
export class UserSplitScript {
  private constructor(
    private readonly split: UserSplit,
    private readonly io: LapseScriptIo,
  ) {}

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    dbDir: string | undefined,
    io: LapseScriptIo,
  ): Promise<number> {
    if (!dbDir) {
      io.error('Не задан DB_DIR — каталог данных, полным путём.');
      return 1;
    }
    const split = UserSplit.at(dbDir);
    io.log(`Каталог данных: ${split.dbDir}`);
    const call = UserSplitScript.parse(args);
    if (call === undefined) {
      io.error(USAGE);
      return 1;
    }
    const script = new UserSplitScript(split, io);
    return call.kind === 'check'
      ? script.check(call.snapshot)
      : script.move(call.direction, call.write);
  }

  private static parse(args: readonly string[]): SplitCall | undefined {
    const [first, snapshot] = args;
    if (first === '--check') {
      if (args.length === 1) return { kind: 'check' };
      // Пустой путь — незаданная переменная: без снимка сверка была бы слабее.
      return args.length === 2 && snapshot && !snapshot.startsWith('--')
        ? { kind: 'check', snapshot }
        : undefined;
    }
    const flags = new Set(args);
    const write = flags.has('--apply');
    const back = flags.has('--rollback');
    return args.length === Number(write) + Number(back)
      ? { kind: 'move', direction: back ? 'back' : 'forward', write }
      : undefined;
  }

  private async check(snapshot: string | undefined): Promise<number> {
    if (snapshot !== undefined) this.io.log(`Снимок: ${resolve(snapshot)}`);
    const issues = await this.split.verify(snapshot);
    if (issues.length === 0) {
      this.io.log(
        snapshot === undefined
          ? 'Оба файла годны. С тем, что было до переноса, не сверялись: --check <снимок>'
          : 'Сверка сошлась: права, личка и прочие поля — как в снимке',
      );
      return 0;
    }
    this.list('Сверка не сошлась', issues);
    return 1;
  }

  private async move(
    direction: SplitDirection,
    write: boolean,
  ): Promise<number> {
    const seen = await this.split.preview(direction);
    this.io.log(TITLES[direction]);
    if (seen.summary) this.summary(direction, seen, seen.summary);
    if (seen.blockers.length > 0) {
      this.list('Переносить нельзя', seen.blockers);
      return 1;
    }
    if (!seen.needed) {
      this.io.log(NOTHING[direction]);
      return 0;
    }
    if (!write) return 0;
    const answer = this.io.prompt(
      `Переписать записи людей (${seen.summary?.people}) в ${this.split.dbDir}? Бот остановлен, снимок снят? Напиши «${YES}»: `,
    );
    if (answer?.trim().toLowerCase() !== YES) {
      this.io.log('Ничего не записано.');
      return 1;
    }
    return this.write(direction, seen);
  }

  private async write(
    direction: SplitDirection,
    seen: SplitPreview,
  ): Promise<number> {
    const done: string[] = [];
    const written = (file: string) => {
      done.push(file);
      this.io.log(`записано: ${file}`);
    };
    let outcome: SplitOutcome;
    try {
      outcome =
        direction === 'forward'
          ? await this.split.apply(seen, written)
          : await this.split.rollback(seen, written);
    } catch (error) {
      this.io.error(`Запись сорвалась: ${(error as Error).message}`);
      this.io.error(
        done.includes(DATA_FILES.user)
          ? `Файл людей записан, но не сверен. ${UserSplitScript.restore()}`
          : `Записано до сбоя: ${done.join(', ') || 'ничего'}. Файл людей прежний целиком: устрани причину и повтори команду`,
      );
      return 1;
    }
    return this.finish(outcome);
  }

  private finish(outcome: SplitOutcome): number {
    switch (outcome.kind) {
      case 'done':
        this.io.log(
          'Сверка сошлась: права, личка и прочие поля — как до переноса',
        );
        return 0;
      case 'mismatch':
        this.list('Записано, но сверка не сошлась', outcome.issues);
        this.io.error(UserSplitScript.restore());
        return 1;
      case 'blocked':
        this.list('Ничего не записано, переносить нельзя', outcome.issues);
        return 1;
      case 'nothing':
      case 'changed':
        this.io.error(
          'Ничего не записано: файлы изменились после предпросмотра — бот не остановлен? Проверь pm2 status и начни заново',
        );
        return 1;
    }
  }

  private summary(
    direction: SplitDirection,
    { needed, members }: SplitPreview,
    all: SplitSummary,
  ): void {
    const { log } = this.io;
    const { channels, dropped, orphans, twinsApart } = all;
    const list = (uuids: readonly string[]) => {
      for (const uuid of uuids) log(`  ${uuid}`);
    };
    log(`Людей: ${all.people}, из них прежнего вида: ${all.old}`);
    log(`Модераторы: ${all.moderators.length}`);
    list(all.moderators);
    log(`Авторы: ${all.authors.length}`);
    list(all.authors);
    log(
      `Личка: open — ${channels.open}, blocked — ${channels.blocked}, неизвестна — ${channels.unknown}`,
    );
    if (direction === 'forward' && needed) {
      log(`Участников будет: ${all.members}`);
      if (members.text !== undefined) {
        log(`Файл ${members.file} уже лежит — будет заменён целиком`);
      }
      log(
        `Снимаются роли: GUEST рядом с другой — ${dropped.GUEST}, SUBSCRIBER — ${dropped.SUBSCRIBER}, MENTOR — ${dropped.MENTOR}`,
      );
    } else {
      log(`Участников: ${all.members}, из них без человека: ${orphans.length}`);
      list(orphans);
    }
    log(
      `Повторяющихся номеров Telegram: ${all.twins}, из них с разными правами: ${twinsApart.length}`,
    );
    list(twinsApart.map((uuids) => uuids.join(', ')));
    if (!all.moderators.includes(NUR_UUID)) {
      log(
        direction === 'forward'
          ? `Внимание: ${NUR_UUID} не модератор — бот запустится, а скрипты от имени модератора откажут`
          : `Внимание: ${NUR_UUID} не модератор. Прежняя версия не стартует, если среди модераторов нет BOT_ADMIN_UUID`,
      );
    }
  }

  private list(title: string, issues: readonly SplitIssue[]): void {
    this.io.error(`${title}: ${issues.length}`);
    for (const { file, record, field, problem } of issues) {
      const place = [record, field].filter((part) => part !== undefined);
      const at = place.length > 0 ? `${file}: ${place.join(', ')}` : file;
      this.io.error(`  ${at} — ${problem}`);
    }
  }

  private static restore(): string {
    return `Бота не запускать, верни снимок — ${GUIDE}`;
  }
}

if (import.meta.main) {
  process.exit(
    await UserSplitScript.run(Bun.argv.slice(2), process.env.DB_DIR, consoleIo),
  );
}
