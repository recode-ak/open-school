import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';

// Что рассылка читает из каталога данных: личка — в записях участников, без их
// файла «закрытых нет» было бы неправдой, и написали бы заблокировавшим.
// Только сухой прогон, без `--send`. Каталог запуска — временный: `.env*`
// проекта не подхватываются; токены ненастоящие, прокси закрыт — до Telegram
// процесс не дойдёт и завершится на `getMe`, уже напечатав счёт адресатов.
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

/** Каталог с данными файлов `files`; путь к нему. */
const dataDir = async (
  files: Readonly<Partial<Record<keyof typeof DATA_FILES, unknown[]>>>,
): Promise<string> => {
  const dbDir = join(root, 'data');
  await mkdir(dbDir);
  for (const [name, records] of Object.entries(files)) {
    const file = DATA_FILES[name as keyof typeof DATA_FILES];
    await Bun.write(join(dbDir, file), JSON.stringify(records));
  }
  return dbDir;
};

const dryRun = async (dbDir: string) => {
  const script = Bun.spawn([process.execPath, SCRIPT], {
    cwd: root,
    env: {
      OLD_BOT_TOKEN: '1:old',
      BOT_TOKEN: '2:new',
      DB_DIR: dbDir,
      HTTPS_PROXY: 'http://127.0.0.1:9',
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

const USERS = [
  { uuid: OPEN, telegramId: 101 },
  { uuid: BLOCKED, telegramId: 102 },
];

test('личка — из файла участников: заблокировавший бота не адресат', async () => {
  const dbDir = await dataDir({
    user: USERS,
    member: [
      { uuid: BLOCKED, roles: [], directChannel: 'blocked' },
      { uuid: OPEN, roles: [], directChannel: 'open' },
    ],
  });

  const { stdout } = await dryRun(dbDir);

  expect(stdout).toContain('Адресаты: 1 ');
  expect(stdout).toContain('заблокировали бота: 1');
}, 20_000);

test('файла участников нет — отказ с путём, адресатов не считает, каталог прежний', async () => {
  const dbDir = await dataDir({ user: USERS });

  const { code, stdout, stderr } = await dryRun(dbDir);

  expect(code).toBe(1);
  expect(stderr).toContain(`нет файла ${join(dbDir, DATA_FILES.member)}`);
  expect(stdout).toBe('');
  expect(await readdir(dbDir)).toEqual(['users']);
}, 20_000);
