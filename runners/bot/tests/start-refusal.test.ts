import { expect, test } from 'bun:test';
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';

const tmp = useTempDir('start-refusal-');

const MAIN = join(import.meta.dir, '../src/main.ts');

// Порядок в `main.ts`: проверка данных раньше лога в каталоге данных, отсева
// повторов и сети. `development` — там писателей больше (`bot.log`). Каталог
// запуска — временный: `.env*` проекта не подхватываются; прокси закрыт —
// сорвись проверка, процесс до Telegram не дойдёт.
test('файла людей нет — процесс бота завершается с отказом, каталог данных прежний', async () => {
  const dbDir = tmp().file('data');
  mkdirSync(dbDir);
  const bot = Bun.spawn([process.execPath, MAIN], {
    cwd: tmp().path,
    env: {
      NODE_ENV: 'development',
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
  expect(stderr).toContain(join(dbDir, 'users/users.json'));
  expect(readdirSync(dbDir)).toEqual([]);
}, 20_000);
