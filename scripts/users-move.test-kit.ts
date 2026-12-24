import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { testUuid } from 'dmg-core/testing';
import type { LapseScriptIo } from './lapse.types';
import { memoryIo } from './lapse-data.test-kit';
import { UsersMoveScript } from './users-move';

export type Row = Readonly<Record<string, unknown>>;

export const id = testUuid;
export const T1 = 1778676960000;
export const T2 = 1778676999000;

export const USERS = 'users/users.json';
export const MOVED = 'users/users-v0.31.0.json';
export const COPY = 'users/users-copy.json';
export const MEMBERS = 'members/members.json';

// Тексты — поведение: по ним оператор при стоящем боте решает, что делать.
export const GUIDE = 'docs/guides/ops/users-move.md';
export const DRY = 'Ничего не записано. Записать — то же с --write';
export const DONE = 'Уже собрано и сошлось';

/** Что выдаёт людей: имена, ники и номера вымышленных. */
export const PRIVATE = /тайн|secret|777/i;

/** Запись `users.json` версии v0.31.0. */
export const person = (n: number, roles: unknown, more: Row = {}): Row => ({
  uuid: id(n),
  name: `Тайное имя ${n}`,
  nick: `secret_nick_${n}`,
  telegramId: 777_000_000 + n,
  roles,
  createdAt: T1,
  updatedAt: T2,
  version: 3,
  ...more,
});

export const member = (n: number, roles: string[], more: Row = {}): Row => ({
  uuid: id(n),
  createdAt: T1,
  updatedAt: T2,
  version: 0,
  roles,
  ...more,
});

/** Он же, каким его отдаёт сервис людей. */
export const view = (n: number, more: Row = {}) => ({
  uuid: id(n),
  name: `Тайное имя ${n}`,
  nick: `secret_nick_${n}`,
  telegramId: 777_000_000 + n,
  createdAt: T1,
  ...more,
});

export const text = (content: unknown) =>
  typeof content === 'string' ? content : JSON.stringify(content, undefined, 2);

/** Каталог данных теста: вымышленные люди во временном каталоге ОС. */
export class UsersMoveDir {
  constructor(private readonly root: () => string) {}

  get path(): string {
    return this.root();
  }

  file(file: string): string {
    return join(this.path, file);
  }

  has(file: string): boolean {
    return existsSync(this.file(file));
  }

  put(file: string, content: unknown): void {
    mkdirSync(dirname(this.file(file)), { recursive: true });
    writeFileSync(this.file(file), text(content));
  }

  rows(file: string): unknown {
    return JSON.parse(readFileSync(this.file(file), 'utf8'));
  }

  /** Всё содержимое каталога: путь → текст файла. */
  contents(): Record<string, string> {
    return Object.fromEntries(
      readdirSync(this.path, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .sort()
        .map((path) => [path, readFileSync(path, 'utf8')]),
    );
  }

  /** Запуск скрипта с ответами на вопросы; `io` — подмена части ввода-вывода. */
  async run(
    args: readonly string[],
    answers: string[] = [],
    io: Partial<LapseScriptIo> = {},
    usersUrl?: string,
  ) {
    const memory = memoryIo(answers);
    const code = await UsersMoveScript.run(
      args,
      { DB_DIR: this.path, USERS_URL: usersUrl },
      { ...memory.io, ...io },
    );
    return { code, out: memory.out, err: memory.err, asked: memory.asked };
  }
}
