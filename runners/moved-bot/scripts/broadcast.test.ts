import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';

// Что рассылка читает из каталога данных: личка — в записях участников; на
// неперенесённых записях или без файла участников «закрытых нет» было бы
// неправдой, и написали бы заблокировавшим — такой каталог отвергает страж.
// Каталог запуска — временный: `.env*` проекта не подхватываются; токены
// ненастоящие, прокси закрыт — до Telegram процесс не дойдёт и с `--send`:
// завершится на `getMe`, уже напечатав счёт адресатов.
// Кого считать адресатом — `moved-audience.test.ts`.

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'broadcast-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const SCRIPT = join(import.meta.dir, 'broadcast.ts');
const OPEN = '00000000-0000-4000-8000-0000000a0001';
const BLOCKED = '00000000-0000-4000-8000-0000000a0002';
const STRANGER = '00000000-0000-4000-8000-0000000a0003';
const LOST = '00000000-0000-4000-8000-0000000a0004';

/** Каталог с данными файлов `files`; путь к нему. */
type Files = Readonly<
  Partial<Record<keyof typeof DATA_FILES, readonly object[]>>
>;

const dataDir = async (files: Files): Promise<string> => {
  const dbDir = join(root, 'data');
  await mkdir(dbDir);
  for (const [name, records] of Object.entries(files)) {
    const file = DATA_FILES[name as keyof typeof DATA_FILES];
    await Bun.write(join(dbDir, file), JSON.stringify(records));
  }
  return dbDir;
};

const run = (dbDir: string, ...args: string[]) => runWith({}, dbDir, ...args);

/** Запуск с добавкой к окружению. */
const runWith = async (
  extra: Readonly<Record<string, string>>,
  dbDir: string,
  ...args: string[]
) => {
  const script = Bun.spawn([process.execPath, SCRIPT, ...args], {
    cwd: root,
    env: {
      OLD_BOT_TOKEN: '1:old',
      BOT_TOKEN: '2:new',
      DB_DIR: dbDir,
      HTTPS_PROXY: 'http://127.0.0.1:9',
      ...extra,
    },
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
    timeout: 15_000,
  });
  const [stdout, stderr] = await Promise.all([
    new Response(script.stdout).text(),
    new Response(script.stderr).text(),
  ]);
  return { code: await script.exited, stdout, stderr };
};

const person = (uuid: string, telegramId: number, extra: object = {}) => ({
  uuid,
  name: 'Человек',
  telegramId,
  createdAt: 1778676960000,
  ...extra,
});
const member = (uuid: string, directChannel: 'open' | 'blocked') => ({
  uuid,
  roles: [],
  directChannel,
  createdAt: 1778676960000,
});

const USERS = [person(OPEN, 101), person(BLOCKED, 102)];
const MEMBERS = [member(BLOCKED, 'blocked'), member(OPEN, 'open')];

test('личка — из файла участников: заблокировавший бота не адресат', async () => {
  const dbDir = await dataDir({ user: USERS, member: MEMBERS });

  const { stdout } = await run(dbDir);

  expect(stdout).toContain('Адресаты: 1 ');
  expect(stdout).toContain('заблокировали бота: 1');
}, 20_000);

test('адресаты — участники: человек без записи участника не в счёт, участник без человека — числом', async () => {
  const dbDir = await dataDir({
    user: [...USERS, person(STRANGER, 103)],
    member: [...MEMBERS, member(LOST, 'open')],
  });

  const { stdout } = await run(dbDir);

  expect(stdout).toContain('Адресаты: 1 ');
  expect(stdout).toContain('нет среди людей: 1');
}, 20_000);

test('сервис людей молчит — рассылка не начата, адресатов не называет', async () => {
  const dbDir = await dataDir({ member: MEMBERS });

  const { code, stdout, stderr } = await runWith(
    { USERS_URL: 'http://127.0.0.1:9' },
    dbDir,
    '--send',
  );

  expect(code).toBe(1);
  expect(stderr).toContain('SERVICE_UNAVAILABLE');
  expect(stdout).not.toContain('Адресаты');
}, 20_000);

test.each<{ title: string; files: Files; says: string }>([
  {
    title: 'файла участников нет',
    files: { user: USERS },
    says: DATA_FILES.member,
  },
  {
    title: 'записи людей прежнего вида',
    files: {
      user: [
        person(OPEN, 101),
        person(BLOCKED, 102, { roles: ['GUEST'], directChannel: 'blocked' }),
      ],
      member: [],
    },
    says: 'прежнего вида — 1',
  },
])(
  '$title — отказ и с --send: адресатов не считает, каталог прежний',
  async ({ files, says }) => {
    const dbDir = await dataDir(files);
    const before = (await readdir(dbDir, { recursive: true })).sort();

    const { code, stdout, stderr } = await run(dbDir, '--send');

    expect(code).toBe(1);
    expect(stderr).toContain('Каталог данных не готов');
    expect(stderr).toContain(says);
    expect(stdout).toBe('');
    expect((await readdir(dbDir, { recursive: true })).sort()).toEqual(before);
  },
  20_000,
);

test('тестовый мир: сухой прогон считает, --send — отказ', async () => {
  const dbDir = await dataDir({ user: USERS, member: MEMBERS });
  await Bun.write(join(dbDir, 'world.json'), '{}');

  expect((await run(dbDir)).stdout).toContain('Адресаты: 1 ');
  const { stdout, stderr } = await run(dbDir, '--send');
  expect(stderr).toContain('world.json');
  expect(stdout).toBe('');
}, 40_000);
