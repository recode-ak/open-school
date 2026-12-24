/**
 * users-move — переезд людей школы в сервис людей и возврат: что школа делает со
 * своими файлами. Команды:
 *
 * - `members` собирает `members/members.json` — запись каждому человеку прежнего
 *   `users/users.json` версии `v0.31.0`: роли платформы и личка бота. Сам
 *   `users.json` не меняет: его принимает сервис, он же нужен откату;
 * - `copy` наполняет копию людей бота ответами сервиса о каждом участнике — до
 *   запуска: иначе при первом же сбое сервиса бот никого не узнал бы;
 * - `back` собирает `users.json` для возврата на `v0.31.0`: прежний файл
 *   (`users/users-v0.31.0.json`), новые люди и всё, что люди поменяли.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/users-move.ts members [--skip <uuid>]… [--write]
 *   DB_DIR=<каталог> USERS_URL=<адрес> bun run scripts/users-move.ts copy [--write]
 *   DB_DIR=<каталог> bun run scripts/users-move.ts back --bot <uuid> [--snapshot <файл>] [--skip <uuid>]… [--write]
 *
 * Без `--write` только читает. С ним — предпросмотр, вопрос, запись на ответ «да»
 * и сверка с диска. Файл пишется, только если его ещё нет. Повторный предпросмотр
 * `members` и `back` — сверка: «уже собрано» или чем отличается.
 *
 * `--skip` у `members` — кого не переносить; список тот же, что у приёма сервиса.
 * У `back` список свой: о ком не вносить ничего нового. `--bot` — `BOT_ADMIN_UUID`
 * прежней версии. `--snapshot` — `user.user.json` из снимка сервиса; без него люди
 * берутся из копии школы: сервис мёртв, и снимка нет. Снимок сверяется с копией
 * школы: кого она знает, а он нет, — помеха, источник урезан.
 *
 * Код 0 — помех нет и всё сошлось. `DB_DIR` обязателен: умолчание `data` писало бы
 * в живое. Но `bun` сам читает `.env` текущего каталога: чтобы `DB_DIR` не пришёл
 * оттуда — `bun --env-file=/dev/null`. В выводе — числа и uuid.
 *
 * ⚠️ На живых данных — только с «да» Нурболата, при остановленном боте и после
 * снимка: порядок — `docs/guides/ops/users-move.md`.
 */
import { resolve } from 'node:path';
import type { LapseScriptIo } from './lapse.types';
import { UsersMoveBack } from './users-move/back';
import { UsersMoveArgs, type UsersMoveCall } from './users-move/call';
import { UsersMoveCopy } from './users-move/copy';
import { UsersMoveMembers } from './users-move/members';
import type {
  UsersMoveCommand,
  UsersMoveIssue,
  UsersMovePreview,
} from './users-move/users-move.types';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

const GUIDE = 'docs/guides/ops/users-move.md';

/** Что скрипт берёт из окружения. */
export type UsersMoveEnv = {
  readonly DB_DIR?: string | undefined;
  readonly USERS_URL?: string | undefined;
};

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/** Разговор с оператором: вызов, предпросмотр, вопрос, итог. */
export class UsersMoveScript {
  private constructor(
    private readonly dbDir: string,
    private readonly io: LapseScriptIo,
  ) {}

  /** Запуск из терминала; ответ — код выхода. */
  static async run(
    args: readonly string[],
    env: UsersMoveEnv,
    io: LapseScriptIo,
  ): Promise<number> {
    if (!env.DB_DIR) {
      io.error('Не задан DB_DIR — каталог данных, полным путём');
      return 1;
    }
    const dbDir = resolve(env.DB_DIR);
    io.log(`Каталог данных: ${dbDir}`);
    const call = UsersMoveArgs.parse(args);
    if (call === undefined) {
      io.error(`Не понимаю вызов. Порядок — ${GUIDE}. Можно:`);
      for (const form of UsersMoveArgs.FORMS) io.error(`  ${form}`);
      return 1;
    }
    return new UsersMoveScript(dbDir, io).start(call, env.USERS_URL);
  }

  private async start(
    call: UsersMoveCall,
    usersUrl: string | undefined,
  ): Promise<number> {
    const { dbDir } = this;
    if (call.command === 'members') {
      return this.collect(new UsersMoveMembers(dbDir, call.skips), call.write);
    }
    if (call.command === 'copy') {
      let copy: UsersMoveCopy;
      try {
        copy = UsersMoveCopy.at(dbDir, usersUrl);
      } catch (error) {
        this.io.error((error as Error).message);
        return 1;
      }
      return this.collect(copy, call.write);
    }
    const { snapshot, ...rest } = call;
    const back = new UsersMoveBack(dbDir, {
      ...rest,
      // Путь — от каталога, где оператор, а не от каталога данных.
      ...(snapshot === undefined ? {} : { snapshot: resolve(snapshot) }),
    });
    return this.collect(back, call.write);
  }

  private async collect<P extends UsersMovePreview>(
    command: UsersMoveCommand<P>,
    write: boolean,
  ): Promise<number> {
    const seen = await command.preview();
    const { rows, issues, lies } = seen;
    for (const line of command.report(seen)) this.io.log(line);
    if (rows === undefined || issues.length > 0) {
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
      `Записать ${command.noun} (${rows.length}) в ${this.dbDir}? Бот остановлен, снимок снят? Напиши «${YES}»: `,
    );
    if (answer?.trim().toLowerCase() !== YES) {
      this.io.log('Ничего не записано');
      return 1;
    }
    return this.write(command, seen, rows.length);
  }

  private async write<P extends UsersMovePreview>(
    command: UsersMoveCommand<P>,
    seen: P,
    count: number,
  ): Promise<number> {
    const { target, noun } = command;
    const files = seen.sources.map(({ file }) => file).join(', ');
    const same = `${files} ${seen.sources.length > 1 ? 'прежние' : 'прежний'}`;
    let changed: string | undefined;
    try {
      changed = await command.write(seen);
    } catch (error) {
      this.io.error(`Запись сорвалась: ${(error as Error).message}`);
      this.io.error(
        `Файла ${target} нет, ${same}: устрани причину и повтори команду`,
      );
      return 1;
    }
    if (changed !== undefined) {
      this.io.error(
        `Ничего не записано: пока ждали ответа, изменился ${changed} — бот не остановлен? Проверь pm2 status и начни заново`,
      );
      return 1;
    }
    this.io.log(`Записано: ${target}`);
    const issues = await command.verify(seen);
    if (issues.length > 0) {
      this.list(
        `Записано, но не сошлось: ${issues.length}. Бота не запускать, порядок — ${GUIDE}`,
        issues,
      );
      return 1;
    }
    this.io.log(`Сошлось: ${noun} — ${count}, ${same}`);
    return 0;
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
    await UsersMoveScript.run(
      Bun.argv.slice(2),
      { DB_DIR: process.env.DB_DIR, USERS_URL: process.env.USERS_URL },
      consoleIo,
    ),
  );
}
