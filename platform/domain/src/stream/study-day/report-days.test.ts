import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from '../school-day';
import { ReportDays } from './report-days';

// Дни записей в polis: о каком дне пишем и сколько ждём неподтверждённый шаг.

const HOUR = 3_600_000;
/** 30 декабря 2026, 00:00 по школе (UTC+5). */
const MIDNIGHT = Date.UTC(2026, 11, 29, 19);
const SPAN = { from: MIDNIGHT - 24 * HOUR, to: MIDNIGHT };
const at = (minutes: number) =>
  new ReportDays(
    new SchoolDay(LocalZone.of('Asia/Oral')),
    MIDNIGHT + minutes * 60_000,
  );

describe('ReportDays', () => {
  it('вчера — весь прошлый день школы', () => {
    expect(at(5).last).toEqual({ day: '2026-12-29', span: SPAN });
    expect(at(5).spanOf('2026-12-29')).toEqual(SPAN);
  });

  it.each([
    ['2026-12-23', false],
    ['2026-12-22', true],
  ])('30 декабря день %s повторять поздно: %s', (day, expected) => {
    expect(at(5).isExpired(day)).toBe(expected);
  });

  it.each([
    ['00:00', 0, true],
    ['04:40', 280, true],
    ['04:49', 289, true],
    // Следующий прогон — в 5:00, polis уже собирает итог
    ['04:50', 290, false],
    ['05:00', 300, false],
    ['через сутки', 24 * 60, false],
  ])('итог потока ждёт шаг до 5:00 — %s', (_time, minutes, expected) => {
    expect(at(minutes).canHoldStream(SPAN)).toBe(expected);
  });

  it.each([
    ['05:00', 300, true],
    ['23:49', 24 * 60 - 11, true],
    // Дальше вчерашним станет уже другой день
    ['23:50', 24 * 60 - 10, false],
  ])('запись студента ждёт шаг весь день — %s', (_time, minutes, expected) => {
    expect(at(minutes).canHoldStudent(SPAN)).toBe(expected);
  });
});
