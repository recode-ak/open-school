import { afterEach, describe, expect, test } from 'bun:test';
import { TestBot } from './test-bot';

const TOKEN = '42:secret';
let server: Bun.Server<undefined> | undefined;
afterEach(() => server?.stop(true));

/** Telegram, который знает одного бота; без имени — отказ. */
const telegram = (username?: string) => {
  const paths: string[] = [];
  server = Bun.serve({
    port: 0,
    fetch: (req) => {
      paths.push(new URL(req.url).pathname);
      return username === undefined
        ? Response.json({ ok: false, error_code: 401 }, { status: 401 })
        : Response.json({ ok: true, result: { id: 42, username } });
    },
  });
  return { url: `http://127.0.0.1:${server.port}`, paths };
};

describe('TestBot', () => {
  test('тестовый бот — его имя', async () => {
    const { url, paths } = telegram('some_test_bot');
    expect(await new TestBot(TOKEN, url).name()).toBe('some_test_bot');
    expect(paths).toEqual([`/bot${TOKEN}/getMe`]);
  });

  test.each(['o_scl_bot', 'O_scl_Bot', 'u7_school_bot'])(
    'боевой бот школы @%s — отказ',
    async (username) => {
      const { url } = telegram(username);
      await expect(new TestBot(TOKEN, url).name()).rejects.toThrow('боевой');
    },
  );

  test('бота не узнали: отказ Telegram или нет сети — отказ, без токена в словах', async () => {
    const { url } = telegram();
    const refused = await new TestBot(TOKEN, url).name().catch(String);
    await server?.stop(true);
    const silent = await new TestBot(TOKEN, url).name().catch(String);
    for (const text of [refused, silent]) {
      expect(text).toContain('не узнали');
      expect(text).not.toContain('secret');
    }
  });
});
