import { expect, test } from 'bun:test';
import { join } from 'node:path';

const TOKEN = '123456789:FAKE-token_FAKE-token_FAKE-token_00';
const CRASH_LOG = join(import.meta.dir, 'crash-log.ts');

type Case = {
  readonly title: string;
  /** Код между `install()` и `started()`; `ask` — запрос к закрытому порту. */
  readonly entry: string;
  /** Дошёл ли вход до конца. */
  readonly isStarted: boolean;
};

/** Процесс, который держит сервер: сам он не кончится, только упадёт. */
const run = async (entry: string) => {
  const child = Bun.spawn(
    [
      process.execPath,
      '-e',
      `import { CrashLog } from ${JSON.stringify(CRASH_LOG)};
       const crash = new CrashLog();
       crash.install();
       const ask = () => fetch('http://127.0.0.1:9/bot' + process.env.FAKE + '/getMe');
       const caught = () => ask().catch((error) => error);
       Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() });
       ${entry}
       console.log('старт окончен');
       crash.started();`,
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

// Печать настоящего процесса: адрес запроса Bun берёт из поля `path` ошибки.
// Когда процесс падает — как у Bun без обработчика.
test.each<Case>([
  {
    title: 'отказ без обработчика после старта',
    entry: 'setTimeout(() => void ask(), 50);',
    isStarted: true,
  },
  {
    title: 'исключение после старта',
    entry: 'const e = await caught(); setTimeout(() => { throw e; }, 50);',
    isStarted: true,
  },
  {
    title: 'фоновый отказ во время старта — старт доходит до конца',
    entry: 'void ask(); await Bun.sleep(300);',
    isStarted: true,
  },
  {
    title: 'исключение во время старта — старт доходит до конца',
    entry:
      'const e = await caught(); setTimeout(() => { throw e; }, 0); await Bun.sleep(300);',
    isStarted: true,
  },
  {
    title: 'сорвался сам старт',
    entry: 'await ask();',
    isStarted: false,
  },
  {
    title: 'сорвался сам старт, отказ сети — причиной другой ошибки',
    entry: 'throw new Error("запрос", { cause: await caught() });',
    isStarted: false,
  },
])(
  '$title: причина в логе без токена, код выхода 1',
  async ({ entry, isStarted }) => {
    const { stdout, stderr, exitCode } = await run(entry);

    expect(stderr).toContain('ECONNREFUSED');
    expect(stderr).toContain('/bot***/getMe');
    expect(stderr).not.toContain(TOKEN);
    expect(stdout.includes('старт окончен')).toBe(isStarted);
    expect(exitCode).toBe(1);
  },
  15_000,
);
