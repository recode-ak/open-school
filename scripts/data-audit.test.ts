import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';

// Запуск `data:audit` процессом: берёт ли точка входа источник людей из
// `USERS_URL`. Что именно находит аудит — `data-dir-audit.test.ts`.

const tmp = useTempDir('data-audit-');

const SCRIPT = join(import.meta.dir, 'data-audit.ts');

test.each<{
  title: string;
  env: Readonly<Record<string, string>>;
  code: number;
  says: string;
}>([
  {
    title: 'с адресом сервиса людей — код 0',
    env: { USERS_URL: 'http://127.0.0.1:9' },
    code: 0,
    says: '',
  },
  {
    title: 'без адреса — код 1 и имя переменной',
    env: {},
    code: 1,
    says: 'USERS_URL',
  },
])('файла людей нет, $title', async ({ env, code, says }) => {
  await Bun.write(tmp().file('members/members.json'), '[]');
  const audit = Bun.spawn([process.execPath, SCRIPT], {
    cwd: tmp().path,
    env: { ...env, DB_DIR: tmp().path },
    stdin: 'ignore',
    stdout: 'ignore',
    stderr: 'pipe',
  });

  const stderr = await new Response(audit.stderr).text();

  expect(await audit.exited).toBe(code);
  expect(stderr).toContain(says);
});
