import { describe, expect, it } from 'bun:test';
import { IdleSweepTime } from './idle-sweep-time';

const NINE = Date.UTC(2026, 11, 19, 4);

describe('IdleSweepTime.slot', () => {
  it.each([
    ['8:59 — рано', Date.UTC(2026, 11, 19, 3, 59), undefined],
    ['9:00', NINE, NINE],
    ['11:20 — решение на миг 9:00', Date.UTC(2026, 11, 19, 6, 20), NINE],
    ['20:59', Date.UTC(2026, 11, 19, 15, 59), NINE],
    ['21:00 — поздно', Date.UTC(2026, 11, 19, 16), undefined],
  ])('%s', (_, at, expected) => {
    expect(new IdleSweepTime(at).slot()).toBe(expected);
  });
});
