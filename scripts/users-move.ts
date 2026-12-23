/**
 * users-move — переезд людей школы в сервис людей: что школа делает со своими
 * файлами. Команда `members` собирает `members/members.json` — запись каждому
 * человеку прежнего `users/users.json` версии `v0.31.0`: роли платформы и личка
 * бота. Сам `users.json` не меняет: его принимает сервис, он же нужен откату.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/users-move.ts members [--skip <uuid>]… [--write]
 *
 * Без `--write` только читает. С ним — предпросмотр, вопрос, запись на ответ «да»
 * и сверка с диска. `--skip` — кого не переносить; список тот же, что у приёма
 * сервиса. Повторный предпросмотр — сверка: «уже собрано» или чем отличается.
 * Код 0 — помех нет и всё сошлось. `DB_DIR` обязателен: умолчание `data` писало бы
 * в живое. Но `bun` сам читает `.env` текущего каталога: чтобы `DB_DIR` не пришёл
 * оттуда — `bun --env-file=/dev/null`. В выводе — числа и uuid.
 *
 * ⚠️ На живых данных — только с «да» Нурболата, при остановленном боте и после
 * снимка: порядок — `docs/guides/ops/users-move.md`.
 */
import { DATA_FILES } from '@o-scl/assembly';
import type { LapseScriptIo } from './lapse.types';
import type { UsersMoveFile } from './users-move/file';
import { UsersMoveMembers } from './users-move/members';
import type {
  MemberRow,
  UsersMoveIssue,
  UsersMovePreview,
  UsersMoveSkipped,
} from './users-move/users-move.types';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

const GUIDE = 'docs/guides/ops/users-move.md';

const USAGE = `Не понимаю вызов. Можно: DB_DIR=<каталог> bun run scripts/users-move.ts members [--skip <uuid>]… [--write]. Порядок — ${GUIDE}`;

/** Личка прежней записи — словами оператора. */
const CHANNELS: Readonly<
  Record<NonNullable<MemberRow['directChannel']>, string>
> = { open: 'открыта', blocked: 'закрыта' };

type MembersCall = {
  readonly skips: readonly string[];
  readonly write: boolean;
};

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/** Разговор с оператором: вызов, предпросмотр, вопрос, итог. */
export class UsersMoveScript {
  private constructor(
    private readonly members: UsersMoveMembers,
    private readonly io: LapseScriptIo,
  ) {}

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    dbDir: string | undefined,
    io: LapseScriptIo,
  ): Promise<number> {
    if (!dbDir) {
      io.error('Не задан DB_DIR — каталог данных, полным путём');
      return 1;
    }
    const members = UsersMoveMembers.at(dbDir);
    io.log(`Каталог данных: ${members.dbDir}`);
    const call = UsersMoveScript.parse(args);
    if (call === undefined) {
      io.error(USAGE);
      return 1;
    }
    return new UsersMoveScript(members, io).collect(call);
  }

  private static parse([command, ...flags]: readonly string[]):
    | MembersCall
    | undefined {
    if (command !== 'members') return undefined;
    const skips: string[] = [];
    let write = false;
    while (flags.length > 0) {
      const flag = flags.shift();
      if (flag === '--write') {
        write = true;
        continue;
      }
      // Пустое значение — незаданная переменная: без пропуска переехал бы лишний.
      const uuid = flags.shift();
      if (flag !== '--skip' || !uuid || uuid.startsWith('--')) return undefined;
      skips.push(uuid);
    }
    return { skips, write };
  }

  private async collect({ skips, write }: MembersCall): Promise<number> {
    const seen = await this.members.preview(skips);
    const { source, members, issues, lies } = seen;
    this.show(seen);
    if (members === undefined || issues.length > 0) {
      this.list(
        `Помехи: ${issues.length}. Ничего не записано, порядок — ${GUIDE}`,
        issues,
      );
      return 1;
    }
    if (lies) {
      this.io.log('Уже собрано и сошлось');
      return 0;
    }
    if (!write) {
      this.io.log('Ничего не записано. Записать — то же с --write');
      return 0;
    }
    const answer = this.io.prompt(
      `Записать участников (${members.length}) в ${this.members.dbDir}? Бот остановлен, снимок снят? Напиши «${YES}»: `,
    );
    if (answer?.trim().toLowerCase() !== YES) {
      this.io.log('Ничего не записано');
      return 1;
    }
    return this.write(source, members);
  }

  private async write(
    source: UsersMoveFile,
    members: readonly MemberRow[],
  ): Promise<number> {
    let changed: string | undefined;
    try {
      changed = await this.members.write(source, members);
    } catch (error) {
      this.io.error(`Запись сорвалась: ${(error as Error).message}`);
      this.io.error(
        `Файла ${DATA_FILES.member} нет, ${DATA_FILES.user} прежний: устрани причину и повтори команду`,
      );
      return 1;
    }
    if (changed !== undefined) {
      this.io.error(
        `Ничего не записано: пока ждали ответа, изменился ${changed} — бот не остановлен? Проверь pm2 status и начни заново`,
      );
      return 1;
    }
    this.io.log(`Записано: ${DATA_FILES.member}`);
    const issues = await this.members.verify(source, members);
    if (issues.length > 0) {
      this.list(
        `Записано, но не сошлось: ${issues.length}. Бота не запускать, порядок — ${GUIDE}`,
        issues,
      );
      return 1;
    }
    this.io.log(
      `Сошлось: участников — ${members.length}, ${DATA_FILES.user} прежний`,
    );
    return 0;
  }

  private show({ source, skipped, members }: UsersMovePreview): void {
    if (source.rows) this.io.log(`Людей в файле: ${source.rows.length}`);
    for (const one of skipped) this.io.log(UsersMoveScript.skippedLine(one));
    if (members === undefined) return;
    this.io.log(`Участников будет: ${members.length}`);
    this.holders('Модераторы', members, 'MODERATOR');
    this.holders('Авторы', members, 'AUTHOR');
    const count = (channel: MemberRow['directChannel']) =>
      members.filter(({ directChannel }) => directChannel === channel).length;
    this.io.log(
      `Личка: закрыта — ${count('blocked')}, открыта — ${count('open')}, неизвестна — ${count(undefined)}`,
    );
  }

  private holders(
    title: string,
    members: readonly MemberRow[],
    role: MemberRow['roles'][number],
  ): void {
    const held = members.filter(({ roles }) => roles.includes(role));
    this.io.log(`${title}: ${held.length}`);
    for (const { uuid } of held) this.io.log(`  ${uuid}`);
  }

  private static skippedLine({
    person: { uuid, roles, directChannel },
    refs,
    refsExact,
  }: UsersMoveSkipped): string {
    const channel = directChannel ? CHANNELS[directChannel] : 'неизвестна';
    return `Пропуск ${uuid}: роли — ${roles.join(', ')}; личка — ${channel}; ссылок — ${refsExact ? '' : 'не меньше '}${refs}`;
  }

  private list(title: string, issues: readonly UsersMoveIssue[]): void {
    this.io.error(title);
    for (const { at, problem } of issues) {
      this.io.error(`  ${at} — ${problem}`);
    }
  }
}

if (import.meta.main) {
  process.exit(
    await UsersMoveScript.run(Bun.argv.slice(2), process.env.DB_DIR, consoleIo),
  );
}
