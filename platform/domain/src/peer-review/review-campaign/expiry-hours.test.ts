import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { ExpiryHours } from './expiry-hours';

describe('ExpiryHours — часы по школе, а не по UTC', () => {
  const hours = new ExpiryHours(LocalZone.of('Asia/Almaty'));

  it.each([
    ['08:59', false],
    ['09:00', true],
    ['20:59', true],
    ['21:00', false],
    ['00:00', false],
  ])('%s — закрывать истёкшие: %s', (time, open) => {
    const at = Date.parse(`2026-12-29T${time}:00+05:00`);

    expect(hours.has(at)).toBe(open);
  });

  it.each([
    ['днём — тот же миг', '2026-12-29T14:07:30.250', '2026-12-29T14:07:30.250'],
    ['ровно девять — тот же миг', '2026-12-29T09:00', '2026-12-29T09:00'],
    ['под утро — девять того же дня', '2026-12-29T00:10', '2026-12-29T09:00'],
    ['ровно 21:00 — девять завтра', '2026-12-29T21:00', '2026-12-30T09:00'],
    ['ночь на Новый год', '2026-12-31T23:59:59', '2027-01-01T09:00'],
  ])('nearest: %s', (_, at, nearest) => {
    expect(hours.nearest(Date.parse(`${at}+05:00`))).toBe(
      Date.parse(`${nearest}+05:00`),
    );
  });
});
