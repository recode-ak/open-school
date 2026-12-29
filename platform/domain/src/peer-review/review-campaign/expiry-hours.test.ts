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
});
