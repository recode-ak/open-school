import { expect, test } from 'bun:test';
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';

const tmp = useTempDir('start-refusal-');

const MAIN = join(import.meta.dir, '../src/main.ts');

const PERSON = {
  uuid: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Никита',
  telegramId: 123456789,
  createdAt: 1778676960000,
};
const PEOPLE = 'users/users.json';
const MEMBERS = 'members/members.json';
/** Копия людей бота: путь ей даёт только `main.ts`. */
const COPY = 'users/users-copy.json';

/** Адрес сервиса людей: страж к нему не ходит, порт закрыт. */
const SERVICE = 'http://127.0.0.1:9';
const NOT_READY = 'Каталог данных не готов';
/** Запись `CrashLog`: вход ставит его раньше всего, что может отказать. */
const CRASH = 'Непойманная ошибка (unhandledRejection), процесс завершается';

type Case = {
  readonly title: string;
  readonly files: Readonly<Record<string, unknown>>;
  readonly mode: 'development' | 'production';
  /** `USERS_URL` процесса; нет — люди из файла каталога. */
  readonly usersUrl?: string;
  /** `POLIS_URL` процесса; не назван — годный адрес. */
  readonly polisUrl?: string;
  /** `FEED_URL` процесса; не назван — годный адрес. */
  readonly feedUrl?: string;
  /** `BOT_TOKEN` процесса; не назван — годный по форме. */
  readonly botToken?: string;
  readonly says: readonly string[];
};

const listing = (dir: string) => readdirSync(dir, { recursive: true }).sort();

/** Процесс бота над каталогом с этими файлами — до его отказа. */
const start = async ({
  files,
  mode,
  usersUrl,
  polisUrl = SERVICE,
  feedUrl = SERVICE,
  botToken = '1:test',
}: Omit<Case, 'title' | 'says'>) => {
  const dbDir = tmp().file('data');
  mkdirSync(dbDir);
  for (const [file, content] of Object.entries(files)) {
    await Bun.write(join(dbDir, file), JSON.stringify(content));
  }
  const before = listing(dbDir);
  const bot = Bun.spawn([process.execPath, MAIN], {
    cwd: tmp().path,
    env: {
      NODE_ENV: mode,
      BOT_TOKEN: botToken,
      COMMUNITY_GROUP_URL: 'https://t.me/test',
      COMMUNITY_GROUP_ID: '-1',
      STUDENT_GROUP_ID: '-2',
      STUDENT_GROUP_INVITE: 'https://t.me/+test',
      DB_DIR: dbDir,
      ...(usersUrl === undefined ? {} : { USERS_URL: usersUrl }),
      POLIS_URL: polisUrl,
      FEED_URL: feedUrl,
      HTTPS_PROXY: 'http://127.0.0.1:9',
    },
    stdin: 'ignore',
    stdout: 'ignore',
    stderr: 'pipe',
    timeout: 15_000,
  });
  const stderr = await new Response(bot.stderr).text();
  return { exitCode: await bot.exited, stderr, dbDir, before };
};

// Порядок в `main.ts`: проверка данных раньше лога в каталоге данных, отсева
// повторов и сети. `development` — там писателей больше (`bot.log`). Каталог
// запуска — временный: `.env*` проекта не подхватываются; прокси закрыт —
// сорвись проверка, процесс до Telegram не дойдёт. Тексты всех отказов —
// `data-dir-guard.test.ts`; здесь — что вход зовёт стража, со своим режимом и
// источником людей. Отказы по адресу — раньше стража, текст у них свой.
test.each<Case>([
  {
    title: 'токена бота нет',
    files: {},
    mode: 'development',
    botToken: '',
    says: ['BOT_TOKEN'],
  },
  {
    title: 'файла людей нет',
    files: {},
    mode: 'development',
    says: [NOT_READY, PEOPLE],
  },
  {
    title: 'записи людей прежнего вида',
    files: { [PEOPLE]: [{ ...PERSON, roles: ['ADMIN'] }], [MEMBERS]: [] },
    mode: 'development',
    says: [NOT_READY, 'прежнего вида — 1'],
  },
  {
    title: 'файла участников нет',
    files: { [PEOPLE]: [PERSON] },
    mode: 'development',
    says: [NOT_READY, MEMBERS],
  },
  {
    title: 'тестовый мир в production',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [], 'world.json': {} },
    mode: 'production',
    usersUrl: SERVICE,
    says: [NOT_READY, 'world.json'],
  },
  {
    title: 'production без адреса сервиса людей',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [] },
    mode: 'production',
    says: ['USERS_URL обязателен в production'],
  },
  {
    title: 'негодный адрес сервиса людей',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [] },
    mode: 'production',
    usersUrl: 'localhost:4000',
    says: ['USERS_URL — адрес сервиса людей'],
  },
  {
    title: 'production без адреса polis',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [] },
    mode: 'production',
    usersUrl: SERVICE,
    polisUrl: '',
    says: ['POLIS_URL обязателен в production'],
  },
  {
    title: 'негодный адрес polis',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [] },
    mode: 'production',
    usersUrl: SERVICE,
    polisUrl: 'localhost:4530',
    says: ['POLIS_URL — адрес polis'],
  },
  {
    title: 'production без адреса шины',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [] },
    mode: 'production',
    usersUrl: SERVICE,
    feedUrl: '',
    says: ['FEED_URL обязателен в production'],
  },
  {
    title: 'негодный адрес шины',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [] },
    mode: 'production',
    usersUrl: SERVICE,
    feedUrl: 'localhost:4520',
    says: ['FEED_URL — адрес шины'],
  },
])(
  '$title — процесс бота завершается с отказом, каталог данных прежний',
  async (refusal) => {
    const { exitCode, stderr, dbDir, before } = await start(refusal);

    expect(exitCode).toBe(1);
    expect(stderr).toContain(CRASH);
    for (const text of refusal.says) expect(stderr).toContain(text);
    expect(stderr).not.toContain(String(PERSON.telegramId));
    expect(listing(dbDir)).toEqual(before);
  },
  20_000,
);

// Копию читает сборка, а не страж: пустой каталог отсева повторов к ней уже
// есть. Файл цел: по нему возвращают людей, если их потерял сервис.
test('копия людей битая — отказ с именем файла, файл прежний', async () => {
  const copy = [{ user: PERSON }];

  const { exitCode, stderr, dbDir } = await start({
    files: { [MEMBERS]: [], [COPY]: copy },
    mode: 'production',
    usersUrl: SERVICE,
  });

  expect(exitCode).toBe(1);
  expect(stderr).toContain(COPY);
  expect(stderr).toContain('испорчен');
  expect(stderr).not.toContain(String(PERSON.telegramId));
  expect(await Bun.file(join(dbDir, COPY)).json()).toEqual(copy);
}, 20_000);
