import { afterEach, describe, expect, test } from 'bun:test';
import { Api } from 'grammy';
import { GrammyBotApi } from './grammy-bot-api';

// Адаптер порта на grammy проверяется на проводе: поддельный Bot API на
// loopback (порт назначает ОС), `Api` grammy с `apiRoot` на него.

const TOKEN = '1:TEST-SECRET-TOKEN';
const SEND = { chat_id: 7350001234, text: 'Привет' };

type Reply = { readonly status: number; readonly body: unknown };

let server: ReturnType<typeof Bun.serve> | undefined;

/** Последний запрос к поддельному Bot API: метод из пути и тело. */
let lastRequest: { method: string; body: unknown } | undefined;

afterEach(async () => {
  await server?.stop(true);
  server = undefined;
  lastRequest = undefined;
});

const connect = (reply: Reply): GrammyBotApi => {
  server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: async (request) => {
      lastRequest = {
        method: new URL(request.url).pathname.split('/').pop() ?? '',
        body: await request.json(),
      };
      return Response.json(reply.body, { status: reply.status });
    },
  });
  return new GrammyBotApi(
    new Api(TOKEN, { apiRoot: `http://127.0.0.1:${server.port}` }),
  );
};

describe('GrammyBotApi', () => {
  test('успех Telegram — { ok: true, result }', async () => {
    const api = connect({
      status: 200,
      body: { ok: true, result: { message_id: 5 } },
    });

    expect(await api.sendMessage(SEND)).toEqual({
      ok: true,
      result: { message_id: 5 },
    });
  });

  test('400 — значение-отказ с error_code и description из ответа', async () => {
    const api = connect({
      status: 400,
      body: {
        ok: false,
        error_code: 400,
        description: 'Bad Request: chat not found',
      },
    });

    expect(await api.sendMessage(SEND)).toEqual({
      ok: false,
      error_code: 400,
      description: 'Bad Request: chat not found',
    });
  });

  test('429 с retry_after — отказ несёт parameters.retry_after', async () => {
    const api = connect({
      status: 429,
      body: {
        ok: false,
        error_code: 429,
        description: 'Too Many Requests: retry after 7',
        parameters: { retry_after: 7 },
      },
    });

    expect(await api.sendMessage(SEND)).toEqual({
      ok: false,
      error_code: 429,
      description: 'Too Many Requests: retry after 7',
      parameters: { retry_after: 7 },
    });
  });

  test('сервер недоступен — бросок с фиксированным текстом, без токена', async () => {
    const closed = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      fetch: () => new Response('нет'),
    });
    const apiRoot = `http://127.0.0.1:${closed.port}`;
    await closed.stop(true);
    const api = new GrammyBotApi(new Api(TOKEN, { apiRoot }));

    let failure: unknown;
    try {
      await api.sendMessage(SEND);
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(Error);
    const message = (failure as Error).message;
    expect(message).toBe('сбой транспорта Bot API');
    expect(message).not.toContain(TOKEN);
    expect(message).not.toContain('127.0.0.1');
  });

  test('deleteMessage — параметры уходят как есть, успех — { ok: true, result }', async () => {
    const api = connect({ status: 200, body: { ok: true, result: true } });

    expect(
      await api.deleteMessage({ chat_id: 7350001234, message_id: 9 }),
    ).toEqual({
      ok: true,
      result: true,
    });
    expect(lastRequest).toEqual({
      method: 'deleteMessage',
      body: { chat_id: 7350001234, message_id: 9 },
    });
  });

  test('deleteMessage — отказ Telegram отдаётся значением, не броском', async () => {
    const api = connect({
      status: 400,
      body: {
        ok: false,
        error_code: 400,
        description: 'Bad Request: message to delete not found',
      },
    });

    expect(
      await api.deleteMessage({ chat_id: 7350001234, message_id: 9 }),
    ).toEqual({
      ok: false,
      error_code: 400,
      description: 'Bad Request: message to delete not found',
    });
  });

  test('sendChatAction — параметры уходят как есть, успех — { ok: true, result }', async () => {
    const api = connect({ status: 200, body: { ok: true, result: true } });

    expect(
      await api.sendChatAction({ chat_id: 7350001234, action: 'typing' }),
    ).toEqual({ ok: true, result: true });
    expect(lastRequest).toEqual({
      method: 'sendChatAction',
      body: { chat_id: 7350001234, action: 'typing' },
    });
  });
});
