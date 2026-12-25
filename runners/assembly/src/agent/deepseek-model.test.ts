import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import type { AgentMessage } from 'dmg-core/agent/app';
import { ASKED_BY, requestOf } from './agent-request.fixture';
import type { AgentTokens } from './agent-usage.types';
import { DeepSeekModel } from './deepseek-model';

// Сети нет: `fetch` подменён. Формат — api-docs.deepseek.com, 2026-12-25.

const KEY = 'sk-test-7Q';
const QUESTION: AgentMessage = { role: 'user', text: 'Где я?' };

type Answer = (n: number, init: RequestInit) => Response | Promise<Response>;

let answer: Answer;
let sent: { url: string; init: RequestInit }[];
let fetched: { mockRestore(): void };

const choice = (message: unknown, finish_reason = 'stop') =>
  Response.json({ choices: [{ index: 0, finish_reason, message }] });
const said = (content: string) => choice({ role: 'assistant', content });
const refused = (status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error: { message: `${KEY} ${ASKED_BY}` } }), {
    status,
    headers,
  });
const call = (id: string, name: string, args: string) => ({
  id,
  type: 'function',
  function: { name, arguments: args },
});

const ask = (
  messages: AgentMessage[] = [QUESTION],
  signal = AbortSignal.timeout(20_000),
) => new DeepSeekModel({ apiKey: KEY }).reply(requestOf(...messages), signal);

/** Тело запроса `n`. */
const body = (n = 0) => JSON.parse(String(sent[n]?.init.body));

beforeEach(() => {
  sent = [];
  answer = () => said('Ок');
  fetched = spyOn(globalThis, 'fetch').mockImplementation((async (
    url: string,
    init: RequestInit,
  ) => {
    sent.push({ url: String(url), init });
    return answer(sent.length, init);
  }) as unknown as typeof fetch);
});

afterEach(() => fetched.mockRestore());

describe('DeepSeekModel: запрос', () => {
  test('настройки пробы — в теле; своя отправка — вместо общей', async () => {
    const own: string[] = [];
    const model = new DeepSeekModel({
      apiKey: KEY,
      thinking: 'disabled',
      maxTokens: 4000,
      fetch: async (_url, init) => {
        own.push(String(init.body));
        return said('Ок');
      },
    });
    await model.reply(requestOf(QUESTION), AbortSignal.timeout(20_000));
    expect(sent).toEqual([]);
    expect(JSON.parse(own[0] ?? '')).toMatchObject({
      thinking: { type: 'disabled' },
      max_tokens: 4000,
    });
  });

  test('адрес, заголовки и тело целиком; перенаправление — отказ', async () => {
    expect(await ask()).toEqual({ kind: 'text', text: 'Ок' });

    const [request] = sent;
    expect(request?.url).toBe('https://api.deepseek.com/chat/completions');
    expect(request?.init.method).toBe('POST');
    expect(request?.init.redirect).toBe('error');
    const headers = new Headers(request?.init.headers);
    expect(headers.get('authorization')).toBe(`Bearer ${KEY}`);
    expect(headers.get('content-type')).toBe('application/json');
    expect(body()).toEqual({
      model: 'deepseek-flash',
      messages: [
        { role: 'system', content: 'Ты помощник.' },
        { role: 'user', content: 'Где я?' },
      ],
      tools: [
        {
          type: 'function',
          function: {
            name: 'stream__listOwnStudents',
            description: 'Мои записи',
            parameters: { type: 'object', properties: {} },
          },
        },
      ],
    });
  });

  test('ключа и спросившего нет в теле, ключ не виден в объекте', async () => {
    await ask();
    expect(sent).toHaveLength(1);
    expect(String(sent[0]?.init.body)).not.toContain(ASKED_BY);
    expect(String(sent[0]?.init.body)).not.toContain(KEY);
    const model = new DeepSeekModel({ apiKey: KEY });
    expect(Bun.inspect(model) + JSON.stringify(model)).not.toContain(KEY);
  });

  test('инструментов нет — поля tools нет', async () => {
    await new DeepSeekModel({ apiKey: KEY }).reply(
      { ...requestOf(QUESTION), tools: [] },
      AbortSignal.timeout(5_000),
    );
    expect(sent).toHaveLength(1);
    expect(body()).not.toHaveProperty('tools');
  });

  test('размышление и слова ответа с вызовами возвращаются как пришли', async () => {
    answer = () =>
      choice(
        {
          role: 'assistant',
          content: 'Смотрю.',
          reasoning_content: 'Нужны записи',
          tool_calls: [
            call('c1', 'stream__listOwnStudents', '{"limit": 5}'),
            call('c2', 'member__getMe', '{}'),
          ],
        },
        'tool_calls',
      );
    const first = await ask();
    if (first.kind !== 'calls') throw new Error(`ответ: ${first.kind}`);
    expect(first.calls).toEqual([
      { id: 'c1', tool: 'stream__listOwnStudents', input: { limit: 5 } },
      { id: 'c2', tool: 'member__getMe', input: {} },
    ]);

    answer = () => said('Готово');
    await ask([
      QUESTION,
      { role: 'agent', calls: first.calls, carry: first.carry },
      {
        role: 'tools',
        results: [
          { id: 'c1', text: 'данные' },
          { id: 'c2', text: 'нельзя', refused: true },
        ],
      },
    ]);
    expect(body(1).messages.slice(1)).toEqual([
      { role: 'user', content: 'Где я?' },
      {
        role: 'assistant',
        content: 'Смотрю.',
        reasoning_content: 'Нужны записи',
        tool_calls: [
          call('c1', 'stream__listOwnStudents', '{"limit":5}'),
          call('c2', 'member__getMe', '{}'),
        ],
      },
      { role: 'tool', tool_call_id: 'c1', content: 'данные' },
      { role: 'tool', tool_call_id: 'c2', content: 'нельзя' },
    ]);
  });

  test('прежний обмен — в сообщении человека: ответа без размышления в запросе нет', async () => {
    await ask([
      { role: 'user', text: 'Сколько шагов?' },
      { role: 'agent', text: 'Двенадцать.' },
      { role: 'user', text: 'А осталось?' },
    ]);
    const messages: { role: string; content: string }[] = body().messages;
    expect(messages.map(({ role }) => role)).toEqual(['system', 'user']);
    const told = messages[1]?.content ?? '';
    const places = ['Сколько шагов?', 'Двенадцать.', 'А осталось?'].map(
      (part) => told.indexOf(part),
    );
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });
});

describe('DeepSeekModel: ответ', () => {
  test.each(['{limit: 5', '', '"текст"', 'null'])(
    'аргументы — не объект JSON (%s) — вызов с пустым входом',
    async (args) => {
      answer = () =>
        choice(
          { content: '', tool_calls: [call('c1', 'x', args)] },
          'tool_calls',
        );
      expect(await ask()).toMatchObject({
        kind: 'calls',
        calls: [{ id: 'c1', tool: 'x', input: {} }],
      });
    },
  );

  test.each([
    ['length', { content: 'Обрезано' }, 'length'],
    ['content_filter', { content: '' }, 'content_filter'],
    ['stop', { content: '  \n' }, 'empty'],
    ['stop', { content: null }, 'empty'],
    ['tool_calls', { content: '', tool_calls: [] }, 'bad_body'],
    ['tool_calls', { content: 'Текст' }, 'bad_body'],
  ])('%s, %j — неудача %s', async (finish, message, reason) => {
    answer = () => choice(message, finish);
    expect(await ask()).toEqual({ kind: 'failed', reason });
  });

  test.each(['не JSON', '{}', '{"choices":[]}', 'null'])(
    'тело %s — bad_body без повтора',
    async (text) => {
      answer = () => new Response(text);
      expect(await ask()).toEqual({ kind: 'failed', reason: 'bad_body' });
      expect(sent).toHaveLength(1);
    },
  );
});

describe('DeepSeekModel: сбои', () => {
  test.each([400, 401, 402])('%d — неудача без повтора', async (status) => {
    answer = () => refused(status);
    expect(await ask()).toEqual({ kind: 'failed', reason: `http_${status}` });
    expect(sent).toHaveLength(1);
  });

  test('429 без retry-after или с долгим — без повтора', async () => {
    answer = () => refused(429);
    expect(await ask()).toEqual({ kind: 'failed', reason: 'http_429' });
    answer = () => refused(429, { 'retry-after': '6' });
    expect(await ask()).toEqual({ kind: 'failed', reason: 'http_429' });
    answer = () => refused(429, { 'retry-after': '-1' });
    expect(await ask()).toEqual({ kind: 'failed', reason: 'http_429' });
    expect(sent).toHaveLength(3);
  });

  test('429 с коротким retry-after — один повтор', async () => {
    answer = (n) =>
      n === 1 ? refused(429, { 'retry-after': '0' }) : said('Со второго');
    expect(await ask()).toEqual({ kind: 'text', text: 'Со второго' });
    expect(sent).toHaveLength(2);
  });

  test('500 дважды — один повтор через секунду, затем неудача', async () => {
    answer = () => refused(500);
    const started = performance.now();
    expect(await ask()).toEqual({ kind: 'failed', reason: 'http_500' });
    expect(performance.now() - started).toBeGreaterThan(900);
    expect(sent).toHaveLength(2);
  });

  test('обрыв — один повтор; второй обрыв — network, текста ошибки нет', async () => {
    answer = (n) => {
      if (n === 1) throw new TypeError(`обрыв ${KEY}`);
      return said('Дозвонился');
    };
    expect(await ask()).toEqual({ kind: 'text', text: 'Дозвонился' });

    sent = [];
    answer = () => {
      throw new TypeError(`обрыв ${KEY}`);
    };
    expect(await ask()).toEqual({ kind: 'failed', reason: 'network' });
    expect(sent).toHaveLength(2);
  });

  test('обрыв при чтении тела — тот же один повтор и network', async () => {
    const broken = () =>
      new Response(
        new ReadableStream({
          start: (stream) => {
            stream.enqueue(new TextEncoder().encode('{"choices":'));
            stream.error(new Error(`обрыв ${KEY}`));
          },
        }),
      );
    answer = (n) => (n === 1 ? broken() : said('Дочитал'));
    expect(await ask()).toEqual({ kind: 'text', text: 'Дочитал' });

    sent = [];
    answer = broken;
    expect(await ask()).toEqual({ kind: 'failed', reason: 'network' });
    expect(sent).toHaveLength(2);
  });

  test('срок вышел во время запроса или паузы — aborted без повтора', async () => {
    answer = (_, { signal }) =>
      new Promise((_resolve, reject) =>
        signal?.addEventListener('abort', () => reject(signal.reason)),
      );
    expect(await ask([QUESTION], AbortSignal.timeout(20))).toEqual({
      kind: 'failed',
      reason: 'aborted',
    });
    expect(sent).toHaveLength(1);

    answer = () => refused(500);
    expect(await ask([QUESTION], AbortSignal.timeout(20))).toEqual({
      kind: 'failed',
      reason: 'aborted',
    });
    expect(sent).toHaveLength(2);
  });

  test('срок вышел, пока читали тело, — aborted, а не bad_body', async () => {
    answer = () =>
      new Response(
        new ReadableStream({
          start: (stream) => {
            setTimeout(() => stream.error(new Error('обрыв')), 40);
          },
        }),
      );
    expect(await ask([QUESTION], AbortSignal.timeout(20))).toEqual({
      kind: 'failed',
      reason: 'aborted',
    });
    expect(sent).toHaveLength(1);
  });
});

describe('DeepSeekModel: ключ', () => {
  test('годен — печатные ASCII без пробелов', () => {
    expect(DeepSeekModel.accepts(KEY)).toBe(true);
    for (const key of ['', 'sk test', 'ключ', 'sk\nx']) {
      expect(DeepSeekModel.accepts(key)).toBe(false);
    }
  });
});

describe('DeepSeekModel: расход', () => {
  /** Что модель сообщила о расходе на ответ с таким `usage`. */
  const spentOn = async (
    body: Record<string, unknown>,
    init: ResponseInit = {},
    signal = new AbortController().signal,
  ) => {
    const spent: AgentTokens[] = [];
    answer = () => Response.json(body, init);
    const model = new DeepSeekModel({
      apiKey: KEY,
      spent: (tokens) => spent.push(tokens),
    });
    await model.reply(requestOf(QUESTION), signal);
    return spent;
  };
  const choices = [{ finish_reason: 'stop', message: { content: 'Да' } }];

  test('кэш, мимо кэша и выход — порознь', async () => {
    const usage = {
      prompt_tokens: 100,
      completion_tokens: 7,
      prompt_cache_hit_tokens: 60,
      prompt_cache_miss_tokens: 40,
    };
    expect(await spentOn({ choices, usage })).toEqual([
      { hit: 60, miss: 40, output: 7 },
    ]);
  });

  test('кэш — во вложенном поле или не назван', async () => {
    const usage = { prompt_tokens: 100, completion_tokens: 7 };
    expect(
      await spentOn({
        choices,
        usage: { ...usage, prompt_tokens_details: { cached_tokens: 30 } },
      }),
    ).toEqual([{ hit: 30, miss: 70, output: 7 }]);
    expect(await spentOn({ choices, usage })).toEqual([
      { hit: 0, miss: 100, output: 7 },
    ]);
  });

  test('негодный для человека ответ оплачен — тоже расход', async () => {
    const usage = { prompt_tokens: 5, completion_tokens: 7 };
    const cut = [{ finish_reason: 'length', message: { content: 'Д' } }];
    expect(await spentOn({ choices: cut, usage })).toHaveLength(1);
    expect(await spentOn({ choices: [], usage })).toHaveLength(1);
    expect(
      await spentOn({ choices, usage }, {}, AbortSignal.abort()),
    ).toHaveLength(1);
  });

  test('отказ, `usage` нет или он не числа — расхода нет, ответ прежний', async () => {
    const usage = { prompt_tokens: 5, completion_tokens: 7 };
    expect(await spentOn({ usage }, { status: 402 })).toEqual([]);
    expect(await spentOn({ choices })).toEqual([]);
    expect(
      await spentOn({ choices, usage: { ...usage, prompt_tokens: -1 } }),
    ).toEqual([]);
    answer = () => Response.json({ choices, usage: 'много' });
    expect(await ask()).toEqual({ kind: 'text', text: 'Да' });
  });
});
