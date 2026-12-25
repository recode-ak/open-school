import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { SilentLogger } from '../testing/silent-logger';
import type { BalanceLevel } from './agent-usage.types';
import { DeepSeekBalance } from './deepseek-balance';

const KEY = 'sk-test-9Z';
type Info = readonly [currency: string, total: string];

describe('DeepSeekBalance', () => {
  let logger: SilentLogger;
  let respond: () => Response | Promise<Response>;
  let calls: [string, RequestInit][];
  let fetched: { mockRestore(): void };

  const read = () => new DeepSeekBalance({ apiKey: KEY, logger }).read();
  const body = (available: boolean, ...infos: Info[]) =>
    Response.json({
      is_available: available,
      balance_infos: infos.map(([currency, total_balance]) => ({
        currency,
        total_balance,
        granted_balance: '0.00',
        topped_up_balance: total_balance,
      })),
    });

  beforeEach(() => {
    logger = new SilentLogger();
    calls = [];
    fetched = spyOn(globalThis, 'fetch').mockImplementation((async (
      url: string,
      init: RequestInit,
    ) => {
      calls.push([url, init]);
      return respond();
    }) as unknown as typeof fetch);
  });
  afterEach(() => fetched.mockRestore());

  test('запрос — GET с ключом в заголовке, без перенаправлений и со сроком', async () => {
    respond = () => body(true, ['USD', '9.00']);
    expect(await read()).toEqual({
      amounts: [{ currency: 'USD', total: 9 }],
      level: 'enough',
    });
    const [[url, init] = ['', {}]] = calls;
    expect(url).toBe('https://api.deepseek.com/user/balance');
    expect(init.method ?? 'GET').toBe('GET');
    expect(init.redirect).toBe('error');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.headers).toEqual({ authorization: `Bearer ${KEY}` });
  });

  test.each([
    ['ровно $2', true, [['USD', '2.00']], 'enough'],
    ['$1,99', true, [['USD', '1.99']], 'low'],
    ['ровно ¥15', true, [['CNY', '15.00']], 'enough'],
    ['¥14,99', true, [['CNY', '14.99']], 'low'],
    [
      'в одной из валют хватает',
      true,
      [
        ['USD', '0.00'],
        ['CNY', '90'],
      ],
      'enough',
    ],
    [
      'мало в обеих',
      true,
      [
        ['USD', '0.00'],
        ['CNY', '3'],
      ],
      'low',
    ],
    ['денег не хватает на запрос', false, [['USD', '9.00']], 'empty'],
  ] as [string, boolean, Info[], BalanceLevel][])(
    'уровень баланса: %s',
    async (_, available, infos, level) => {
      respond = () => body(available, ...infos);
      expect((await read())?.level).toBe(level);
    },
  );

  test('денег нет, сумм нет — кончились', async () => {
    respond = () => body(false);
    expect(await read()).toEqual({ amounts: [], level: 'empty' });
    expect(logger.records).toEqual([]);
  });

  test('ключ не принят — один error на полосу, успешный ответ её кончает', async () => {
    const balance = new DeepSeekBalance({ apiKey: KEY, logger });
    const errors = () =>
      logger.records.filter(({ level }) => level === 'error');
    const answers = async (...statuses: number[]) => {
      for (const status of statuses) {
        respond = () =>
          status === 200
            ? body(true, ['USD', '9.00'])
            : new Response(KEY, { status });
        await balance.read();
      }
    };
    await answers(401, 401, 503, 401);
    expect(errors().map(({ message }) => message)).toEqual([
      'Ключ DeepSeek не принят, агент не отвечает',
    ]);
    await answers(200, 401);
    expect(errors()).toHaveLength(2);
    expect(JSON.stringify(logger.records)).not.toContain(KEY);
  });

  test.each([
    ['отказ', () => new Response(KEY, { status: 503 }), 'http_503'],
    ['не JSON', () => new Response('<html>'), 'bad_body'],
    ['пустой список', () => body(true), 'bad_body'],
    ['сумма не число', () => body(true, ['USD', 'много']), 'bad_body'],
    ['сумма пуста', () => body(true, ['USD', ' ']), 'bad_body'],
    ['чужая валюта', () => body(true, ['EUR', '1.00']), 'bad_body'],
    [
      'обрыв',
      () => {
        throw new TypeError(KEY);
      },
      'network',
    ],
  ] as [string, () => Response, string][])(
    '%s — не прочитан, в логе причина без ключа',
    async (_, response, reason) => {
      respond = response;
      expect(await read()).toBeUndefined();
      const [record, ...rest] = logger.records;
      expect(rest).toEqual([]);
      expect(record?.level).toBe('warn');
      expect(JSON.stringify(record)).toContain(reason);
      expect(JSON.stringify(record)).not.toContain(KEY);
    },
  );
});
