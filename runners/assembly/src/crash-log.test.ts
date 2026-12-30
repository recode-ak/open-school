import { expect, test } from 'bun:test';
import { join } from 'node:path';

const TOKEN = '123456789:FAKE-token_FAKE-token_FAKE-token_00';
const CRASH_LOG = join(import.meta.dir, 'crash-log.ts');

type Case = {
  readonly title: string;
  /** Код после `install()`; `ask` — запрос к закрытому порту. */
  readonly entry: string;
  readonly origin: 'uncaughtException' | 'unhandledRejection';
  readonly says: readonly string[];
};

/** Процесс, который держит сервер: сам он не кончится, только упадёт. */
const run = async (entry: string) => {
  const child = Bun.spawn(
    [
      process.execPath,
      '-e',
      `import { CrashLog } from ${JSON.stringify(CRASH_LOG)};
       new CrashLog().install();
       const ask = () => fetch('http://127.0.0.1:9/bot' + process.env.FAKE + '/getMe');
       const caught = () => ask().catch((error) => error);
       Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() });
       ${entry}
       console.log('вход окончен');`,
    ],
    {
      env: { FAKE: TOKEN },
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
      timeout: 10_000,
    },
  );
  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { stdout, stderr, exitCode: await child.exited };
};

const NETWORK = ['ECONNREFUSED', '/bot***/getMe'];

// Запись — из stderr настоящего процесса, через pipe, как у pm2.
test.each<Case>([
  {
    title: 'отказ без обработчика',
    entry: 'setTimeout(() => void ask(), 50);',
    origin: 'unhandledRejection',
    says: NETWORK,
  },
  {
    title: 'исключение',
    entry: 'const e = await caught(); setTimeout(() => { throw e; }, 50);',
    origin: 'uncaughtException',
    says: NETWORK,
  },
  {
    title: 'сорвался сам вход, отказ сети — причиной другой ошибки',
    entry: 'throw new Error("запрос", { cause: await caught() });',
    origin: 'unhandledRejection',
    says: ['запрос', ...NETWORK],
  },
  {
    title: 'не ошибка',
    entry: 'setTimeout(() => void Promise.reject("строка"), 50);',
    origin: 'unhandledRejection',
    says: ['string', 'строка'],
  },
  {
    title: 'печать самой ошибки бросает',
    entry:
      'setTimeout(() => { throw { [Bun.inspect.custom]() { throw new Error(); } }; }, 50);',
    origin: 'uncaughtException',
    says: ['подробности не печатаются'],
  },
])(
  '$title: запись без токена, код выхода 1',
  async ({ entry, origin, says }) => {
    const { stderr, exitCode } = await run(entry);

    expect(stderr).toContain(
      `Непойманная ошибка (${origin}), процесс завершается: `,
    );
    for (const text of says) expect(stderr).toContain(text);
    expect(stderr).not.toContain(TOKEN);
    expect(exitCode).toBe(1);
  },
  15_000,
);

test('фоновый сбой во время старта обрывает старт сразу', async () => {
  const { stdout, exitCode } = await run('void ask(); await Bun.sleep(5_000);');

  expect(stdout).not.toContain('вход окончен');
  expect(exitCode).toBe(1);
}, 15_000);

test('длинная запись доходит целиком', async () => {
  const { stderr } = await run(
    'throw new Error("я".repeat(500_000) + "КОНЕЦ");',
  );

  expect(stderr).toContain(`${'я'.repeat(500_000)}КОНЕЦ`);
}, 15_000);
