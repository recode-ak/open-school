import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { TempDir } from 'dmg-core/testing';
import type { ProbeNetwork } from './live-probe.types';
import { ProbeBudget } from './live-probe-budget';

// Сети нет: обращение — подменённая функция.

let tmp: TempDir;
let dir: string;
let sent: number;
let answer: () => Response | Promise<Response>;

const network: ProbeNetwork = async () => {
  sent += 1;
  return answer();
};
const open = () => new ProbeBudget(dir, network);
/** Обращение: 1000 токенов вывода — в пик $0,0012 сверх тела. */
const post = (budget: ProbeBudget, body: object = { max_tokens: 1000 }) =>
  budget.fetch('https://model.test', { body: JSON.stringify(body) });
const file = () => join(dir, 'spent.jsonl');
const total = () =>
  readFileSync(file(), 'utf8')
    .trim()
    .split('\n')
    .reduce((sum, line) => sum + JSON.parse(line).usd, 0);
const spent = (usd: number) =>
  appendFileSync(file(), `${JSON.stringify({ usd })}\n`);

beforeEach(() => {
  tmp = TempDir.create('live-probe-budget-');
  dir = join(tmp.path, 'state');
  sent = 0;
  answer = () => new Response('{}');
});
afterEach(() => tmp.dispose());

describe('ProbeBudget', () => {
  test('запас лежит в журнале до обращения, после ответа — факт', async () => {
    const budget = open();
    let during = 0;
    answer = () => {
      during = total();
      return new Response('{}');
    };
    await post(budget);
    expect(during).toBeGreaterThanOrEqual(0.0012);

    budget.settle({ hit: 0, miss: 100, output: 10 });
    expect(total()).toBeGreaterThan(0);
    expect(total()).toBeLessThan(0.0001);
    const { tokens, usd, heldUsd } = budget.take();
    expect(tokens).toEqual({ hit: 0, miss: 100, output: 10 });
    expect(usd).toBeCloseTo(total(), 9);
    expect(heldUsd).toBeCloseTo(0, 9);
    expect(budget.take().usd).toBe(0);
  });

  test('без max_tokens запас — умолчание поставщика: 64K, без размышления 8K', async () => {
    await post(open(), {});
    const thinking = total();
    expect(thinking).toBeGreaterThanOrEqual((65_536 * 1.2) / 1e6);
    await post(open(), { thinking: { type: 'disabled' } });
    expect(total() - thinking).toBeGreaterThanOrEqual((8192 * 1.2) / 1e6);
    expect(total() - thinking).toBeLessThan(0.011);
  });

  test('вход считается по байтам тела', async () => {
    await post(open(), { max_tokens: 1, text: 'я'.repeat(100_000) });
    expect(total()).toBeGreaterThanOrEqual((200_000 * 0.3) / 1e6);
  });

  test('расход переживает перезапуск; запас не помещается — обращения нет', async () => {
    open();
    spent(0.9995);
    const budget = open();
    await expect(post(budget)).rejects.toThrow('предел');
    expect(sent).toBe(0);
    expect(budget.stopped).toContain('$1');
    expect(total()).toBeCloseTo(0.9995, 9);
  });

  test('после стопа не пускает и то, что поместилось бы', async () => {
    const budget = open();
    spent(0.9995);
    await expect(post(budget)).rejects.toThrow();
    await expect(post(budget, { max_tokens: 1 })).rejects.toThrow();
    expect(sent).toBe(0);
  });

  test('два прогона разом предела не обходят', async () => {
    const budgets = [open(), open()];
    let highest = 0;
    answer = () => {
      highest = Math.max(highest, total());
      return new Response('{}');
    };
    for (let i = 0; i < 20; i += 1) {
      await Promise.allSettled(budgets.map((budget) => post(budget, {})));
    }
    expect(sent).toBe(12);
    expect(highest).toBeLessThanOrEqual(1);
  });

  test.each<[string, () => void]>([
    ['журнала нет, каталог есть', () => rmSync(file())],
    ['журнал пуст', () => writeFileSync(file(), '')],
    ['строка битая', () => appendFileSync(file(), '{"usd":0.0')],
    ['не число', () => appendFileSync(file(), '{"usd":"0"}\n')],
    ['сумма меньше нуля', () => spent(-5)],
    [
      'журнал не читается',
      () => {
        rmSync(file());
        mkdirSync(file());
      },
    ],
  ])('%s — стоп, а не «ноль»', async (_, spoil) => {
    open();
    spoil();
    const attempt = async () => post(open());
    await expect(attempt()).rejects.toThrow();
    expect(sent).toBe(0);
  });

  test('журнал испорчен посреди прогона — стоп', async () => {
    const budget = open();
    await post(budget);
    rmSync(file());
    await expect(post(budget)).rejects.toThrow();
    expect(sent).toBe(1);
    expect(budget.stopped).toBeDefined();
  });

  test('4xx поставщик не считал: запас снят', async () => {
    answer = () => new Response('', { status: 400 });
    const budget = open();
    await post(budget);
    expect(total()).toBeCloseTo(0, 9);
    expect(budget.take().heldUsd).toBeCloseTo(0, 9);
  });

  test.each<[string, () => Promise<Response>]>([
    ['5xx', async () => new Response('', { status: 503 })],
    ['обрыв', () => Promise.reject(new Error('обрыв'))],
    ['ответ без расхода', async () => new Response('{}')],
  ])('%s: запас остаётся потраченным', async (_, response) => {
    answer = response;
    const budget = open();
    await post(budget).catch(() => {});
    expect(total()).toBeGreaterThanOrEqual(0.0012);
    expect(budget.take().heldUsd).toBeCloseTo(total(), 9);
  });
});
