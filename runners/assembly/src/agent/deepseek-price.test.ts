import { describe, expect, test } from 'bun:test';
import { DeepSeekPrice } from './deepseek-price';

const M = 1_000_000;
/** Декабрь 2026, UTC: 25-е — пятница, 28-е — понедельник. */
const at = (day: number, hour: number, minute = 0) =>
  Date.UTC(2026, 11, day, hour, minute);

describe('DeepSeekPrice', () => {
  test('вне пика и в пик — по строке прейскуранта на каждый вид токенов', () => {
    const usd = (hit: number, miss: number, output: number, hour: number) =>
      new DeepSeekPrice(at(25, hour)).usd({ hit, miss, output });
    expect(usd(M, 0, 0, 5)).toBeCloseTo(0.003, 9);
    expect(usd(0, M, 0, 5)).toBeCloseTo(0.15, 9);
    expect(usd(0, 0, M, 5)).toBeCloseTo(0.6, 9);
    expect(usd(M, 0, 0, 2)).toBeCloseTo(0.006, 9);
    expect(usd(0, M, 0, 2)).toBeCloseTo(0.3, 9);
    expect(usd(0, 0, M, 2)).toBeCloseTo(1.2, 9);
  });

  test.each([
    ['00:59', at(25, 0, 59), false],
    ['01:00', at(25, 1), true],
    ['03:59', at(25, 3, 59), true],
    ['04:00', at(25, 4), false],
    ['05:59', at(25, 5, 59), false],
    ['06:00', at(25, 6), true],
    ['09:59', at(25, 9, 59), true],
    ['10:00', at(25, 10), false],
    ['суббота 02:00', at(26, 2), false],
    ['воскресенье 07:00', at(27, 7), false],
    ['понедельник 07:00', at(28, 7), true],
  ])('пик по UTC: %s', (_, moment, peak) => {
    const usd = new DeepSeekPrice(moment).usd({ hit: 0, miss: 0, output: M });
    expect(usd).toBeCloseTo(peak ? 1.2 : 0.6, 9);
  });

  test('верхняя цена — цена пика', () => {
    const tokens = { hit: M, miss: M, output: M };
    expect(DeepSeekPrice.highestUsd(tokens)).toBeCloseTo(1.506, 9);
  });
});
