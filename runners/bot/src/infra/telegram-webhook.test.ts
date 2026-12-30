import { beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { MemoryLogger } from 'dmg-core/testing';
import { TELEGRAM_ALLOWED_UPDATES } from 'dmg-ui/tg-bot';
import { TelegramWebhook } from './telegram-webhook';

// Вебхук проверяет секрет до разбора тела: без заголовка или с неверным —
// 401 и приёмник не вызван (критерий 9). Отказ пишется в лог без значений.

const URL_PUBLIC = 'https://bot.example.test/telegram';
const PATH = '/telegram';
const SECRET = 'secret_Value-123';
const HEADER = 'X-Telegram-Bot-Api-Secret-Token';

describe('TelegramWebhook', () => {
  let logger: MemoryLogger;
  let webhook: TelegramWebhook;
  let received: Request[];
  const receive = async (req: Request): Promise<Response> => {
    received.push(req);
    return new Response('принято', { status: 200 });
  };

  const post = (headers: Record<string, string> = {}, path = PATH) =>
    new Request(`http://127.0.0.1:3000${path}`, {
      method: 'POST',
      headers,
      body: '{"update_id":1}',
    });

  beforeEach(() => {
    logger = new MemoryLogger();
    received = [];
    webhook = new TelegramWebhook({
      url: URL_PUBLIC,
      path: PATH,
      secret: SECRET,
      logger,
    });
  });

  test('POST без заголовка секрета — 401, приёмник не вызван', async () => {
    const res = await webhook.fetch(post(), receive);

    expect(res.status).toBe(401);
    expect(received).toHaveLength(0);
  });

  test('неверный заголовок той же длины и другой длины — 401, приёмник не вызван', async () => {
    const sameLength = 'X'.repeat(SECRET.length);
    const otherLength = `${SECRET}-extra`;

    const first = await webhook.fetch(post({ [HEADER]: sameLength }), receive);
    const second = await webhook.fetch(
      post({ [HEADER]: otherLength }),
      receive,
    );

    expect(first.status).toBe(401);
    expect(second.status).toBe(401);
    expect(received).toHaveLength(0);
  });

  test('верный заголовок — ответ приёмника, вызван один раз', async () => {
    const res = await webhook.fetch(post({ [HEADER]: SECRET }), receive);

    expect(res.status).toBe(200);
    expect(await res.text()).toBe('принято');
    expect(received).toHaveLength(1);
  });

  test('чужой путь и GET — 404, приёмник не вызван', async () => {
    const otherPath = await webhook.fetch(
      post({ [HEADER]: SECRET }, '/other'),
      receive,
    );
    const get = await webhook.fetch(
      new Request(`http://127.0.0.1:3000${PATH}`, {
        method: 'GET',
        headers: { [HEADER]: SECRET },
      }),
      receive,
    );

    expect(otherPath.status).toBe(404);
    expect(get.status).toBe(404);
    expect(received).toHaveLength(0);
  });

  test('install — setWebhook с адресом, secret_token и allowed_updates пакета', async () => {
    const calls: unknown[][] = [];
    const api = {
      setWebhook: async (...args: unknown[]) => {
        calls.push(args);
        return true;
      },
    };

    await webhook.install(api as never);

    expect(calls).toEqual([
      [
        URL_PUBLIC,
        {
          secret_token: SECRET,
          allowed_updates: [...TELEGRAM_ALLOWED_UPDATES],
        },
      ],
    ]);
  });

  test('install: сбой setWebhook — бросок без токена в тексте, строке и inspect', async () => {
    const TOKEN = '123456:AAH-secret_token';
    const failure = Object.assign(
      new Error(
        `Network request for 'setWebhook' failed: /bot${TOKEN}/setWebhook`,
      ),
      { error: new Error(`https://api.telegram.org/bot${TOKEN}/setWebhook`) },
    );
    const api = {
      setWebhook: async () => {
        throw failure;
      },
    };

    const thrown = await webhook.install(api as never).catch((e: unknown) => e);

    expect(thrown).toBeInstanceOf(Error);
    const err = thrown as Error;
    expect(err.message).not.toContain(TOKEN);
    expect(String(err)).not.toContain(TOKEN);
    expect(Bun.inspect(err)).not.toContain(TOKEN);
    expect(err.cause).toBeUndefined();
    expect(JSON.stringify(logger.records)).not.toContain(TOKEN);
  });

  test('пустой секрет — бросок при сборке', () => {
    expect(
      () =>
        new TelegramWebhook({
          url: URL_PUBLIC,
          path: PATH,
          secret: '',
          logger,
        }),
    ).toThrow();
  });

  test('запись об отказе — info без секрета и присланного значения', async () => {
    const sent = 'prislan-neverniy-token';

    await webhook.fetch(post({ [HEADER]: sent }), receive);
    await webhook.fetch(post(), receive);

    expect(logger.records).toEqual([
      {
        level: 'info',
        source: 'webhook',
        message: expect.any(String),
        meta: { reason: 'mismatch' },
      },
      {
        level: 'info',
        source: 'webhook',
        message: expect.any(String),
        meta: { reason: 'missing' },
      },
    ]);
    const dump = JSON.stringify(logger.records);
    expect(dump).not.toContain(SECRET);
    expect(dump).not.toContain(sent);
  });
});

// Отдельный процесс: ошибку из `fetch` сервера Bun печатает сам, мимо консоли.
test('listen: сетевая ошибка приёмника — 500, запись без токена', async () => {
  const token = '123456789:FAKE-token_FAKE-token_FAKE-token_00';
  const child = Bun.spawn(
    [
      process.execPath,
      '-e',
      `import { ConsoleLogger } from '@o-scl/assembly';
       import { TelegramWebhook } from ${JSON.stringify(join(import.meta.dir, 'telegram-webhook.ts'))};
       const webhook = new TelegramWebhook({
         url: '${URL_PUBLIC}', path: '${PATH}', secret: '${SECRET}',
         logger: new ConsoleLogger(),
       });
       const server = webhook.listen(0, () =>
         fetch('http://127.0.0.1:9/bot' + process.env.FAKE + '/sendMessage'));
       const answer = await fetch(new URL('${PATH}', server.url), {
         method: 'POST', headers: { '${HEADER}': '${SECRET}' }, body: '{}',
       });
       console.log('ответ', answer.status);
       process.exit(0);`,
    ],
    {
      cwd: import.meta.dir,
      env: { FAKE: token },
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
      timeout: 15_000,
    },
  );
  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);

  expect(stdout).toContain('ответ 500');
  expect(stderr).toContain('[webhook] сбой обработки запроса');
  expect(stderr).toContain('Unable to connect');
  expect(stdout + stderr).not.toContain(token);
}, 20_000);
