import { expect, test } from 'bun:test';
import { join } from 'node:path';

const MAIN = join(import.meta.dir, '../src/main.ts');
const LOCAL_TELEGRAM = join(import.meta.dir, 'fixtures/local-telegram.ts');
const OLD = '111111111:FAKE-old-token_FAKE-old-token_000000';
const NEW = '222222222:FAKE-new-token_FAKE-new-token_000000';

/** Настоящий `main.ts` отдельным процессом: окружение — только названное. */
const spawn = (env: Record<string, string>, preload: readonly string[] = []) =>
  Bun.spawn([process.execPath, ...preload, MAIN], {
    cwd: import.meta.dir,
    env,
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
    timeout: 10_000,
  });

const ended = async (child: ReturnType<typeof spawn>) => {
  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { stdout, stderr, exitCode: await child.exited };
};

const message = (id: number) => ({
  update_id: id,
  message: {
    message_id: id,
    date: 1,
    text: 'привет',
    chat: { id: 7, type: 'private', first_name: 'Аня' },
    from: { id: 7, is_bot: false, first_name: 'Аня' },
  },
});

/**
 * Заменитель Telegram: одна пачка из трёх сообщений, ответ на каждое — не
 * сразу, следующий `getUpdates` обрывается. `onFirstSend` — первая отправка.
 */
const telegram = (onFirstSend: () => void) => {
  let polled = false;
  let sending = false;
  let answered = 0;
  const server = Bun.listen({
    hostname: '127.0.0.1',
    port: 0,
    socket: {
      async data(socket, data) {
        const method = /\/bot[^/]+\/(\w+)/.exec(data.toString())?.[1];
        if (method === undefined) return;
        const reply = (result: unknown) => {
          const body = JSON.stringify({ ok: true, result });
          socket.write(
            `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`,
          );
        };
        if (method === 'getMe') {
          reply({ id: 1, is_bot: true, first_name: 'x', username: 'x_bot' });
        } else if (method === 'deleteWebhook') {
          reply(true);
        } else if (method === 'sendMessage') {
          if (!sending) onFirstSend();
          sending = true;
          await Bun.sleep(100);
          answered += 1;
          reply({ message_id: 9, date: 1, chat: { id: 7, type: 'private' } });
        } else if (method === 'getUpdates' && !polled) {
          polled = true;
          reply([message(1), message(2), message(3)]);
        } else {
          socket.terminate();
        }
      },
    },
  });
  return {
    root: `http://127.0.0.1:${server.port}`,
    answered: () => answered,
    close: () => server.stop(true),
  };
};

test('нет токенов — запись о сбое, код 1', async () => {
  const { stderr, exitCode } = await ended(spawn({}));

  expect(stderr).toContain(
    'Непойманная ошибка (unhandledRejection), процесс завершается',
  );
  expect(stderr).toContain('OLD_BOT_TOKEN и BOT_TOKEN обязательны');
  expect(exitCode).toBe(1);
}, 15_000);

test('остановка с обрывом последнего getUpdates — пачка доведена, код 1, токена в логе нет', async () => {
  const local = telegram(() => child.kill('SIGTERM'));
  const child = spawn(
    { TELEGRAM_ROOT: local.root, OLD_BOT_TOKEN: OLD, BOT_TOKEN: NEW },
    ['--preload', LOCAL_TELEGRAM],
  );
  try {
    const { stdout, stderr, exitCode } = await ended(child);

    expect(stderr).toContain('moved-bot: остановка — ошибка транспорта');
    expect(local.answered()).toBe(3);
    // Завершился сам: снятый по сроку вернул бы код сигнала
    expect(exitCode).toBe(1);
    for (const token of [OLD, NEW]) {
      expect(stdout + stderr).not.toContain(token);
    }
  } finally {
    local.close();
  }
}, 15_000);
