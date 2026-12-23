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

type Case = {
  readonly title: string;
  readonly files: Readonly<Record<string, unknown>>;
  readonly mode: 'development' | 'production';
  readonly says: string;
};

// Порядок в `main.ts`: проверка данных раньше лога в каталоге данных, отсева
// повторов и сети. `development` — там писателей больше (`bot.log`). Каталог
// запуска — временный: `.env*` проекта не подхватываются; прокси закрыт —
// сорвись проверка, процесс до Telegram не дойдёт. Тексты всех отказов —
// `data-dir-guard.test.ts`; здесь — что вход зовёт стража и со своим режимом.
test.each<Case>([
  {
    title: 'файла людей нет',
    files: {},
    mode: 'development',
    says: PEOPLE,
  },
  {
    title: 'записи людей прежнего вида',
    files: { [PEOPLE]: [{ ...PERSON, roles: ['ADMIN'] }], [MEMBERS]: [] },
    mode: 'development',
    says: 'прежнего вида — 1',
  },
  {
    title: 'файла участников нет',
    files: { [PEOPLE]: [PERSON] },
    mode: 'development',
    says: MEMBERS,
  },
  {
    title: 'тестовый мир в production',
    files: { [PEOPLE]: [PERSON], [MEMBERS]: [], 'world.json': {} },
    mode: 'production',
    says: 'world.json',
  },
])(
  '$title — процесс бота завершается с отказом, каталог данных прежний',
  async ({ files, mode, says }) => {
    const dbDir = tmp().file('data');
    mkdirSync(dbDir);
    for (const [file, content] of Object.entries(files)) {
      await Bun.write(join(dbDir, file), JSON.stringify(content));
    }
    const before = readdirSync(dbDir, { recursive: true }).sort();
    const bot = Bun.spawn([process.execPath, MAIN], {
      cwd: tmp().path,
      env: {
        NODE_ENV: mode,
        BOT_TOKEN: '1:test',
        COMMUNITY_GROUP_URL: 'https://t.me/test',
        COMMUNITY_GROUP_ID: '-1',
        STUDENT_GROUP_ID: '-2',
        STUDENT_GROUP_INVITE: 'https://t.me/+test',
        DB_DIR: dbDir,
        HTTPS_PROXY: 'http://127.0.0.1:9',
      },
      stdin: 'ignore',
      stdout: 'ignore',
      stderr: 'pipe',
      timeout: 15_000,
    });

    const stderr = await new Response(bot.stderr).text();

    expect(await bot.exited).toBe(1);
    expect(stderr).toContain('Каталог данных не готов');
    expect(stderr).toContain(says);
    expect(readdirSync(dbDir, { recursive: true }).sort()).toEqual(before);
  },
  20_000,
);
