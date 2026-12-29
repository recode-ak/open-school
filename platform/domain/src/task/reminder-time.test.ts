import { describe, expect, it } from 'bun:test';
import { ReminderTime } from './reminder-time';

// Сводка решает на миг сегодняшних 9:00 по школе (04:00 UTC), в какой бы час до
// 21:00 ни прошёл прогон: polis молчал в 9 — сводка придёт в тот же день.

const NINE = Date.UTC(2026, 11, 19, 4);

describe('ReminderTime.slot', () => {
  it.each([
    ['8:59 — рано', Date.UTC(2026, 11, 19, 3, 59), undefined],
    ['9:00', NINE, NINE],
    ['11:20 — на миг девяти', Date.UTC(2026, 11, 19, 6, 20), NINE],
    ['20:59', Date.UTC(2026, 11, 19, 15, 59), NINE],
    ['21:00 — поздно', Date.UTC(2026, 11, 19, 16), undefined],
  ])('%s', (_, at, expected) => {
    expect(new ReminderTime(at).slot()).toBe(expected);
  });
});
