import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from '../school-day';
import { ReportWeeks } from './report-weeks';

// Недели записей в polis: о какой пишем, до каких пор и сколько ждём
// неподтверждённый шаг. Школа — Asia/Oral, UTC+5.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Понедельник 4 января 2027, 0:00 по школе. */
const MONDAY = Date.UTC(2027, 0, 3, 19);
const SPAN = { from: MONDAY - 7 * DAY, to: MONDAY };
const LAST = '2027-01-03';
const at = (hours: number) =>
  new ReportWeeks(
    new SchoolDay(LocalZone.of('Asia/Oral')),
    MONDAY + hours * HOUR,
  );

describe('ReportWeeks', () => {
  it.each([
    ['понедельник 0:00', 0],
    ['понедельник 5:00', 5],
    ['воскресенье 23:00', 7 * 24 - 1],
  ])('%s — прошлая неделя, целиком', (_time, hours) => {
    expect(at(hours).last).toEqual({ day: LAST, span: SPAN });
    expect(at(hours).week).toMatchObject({
      monday: '2027-01-04',
      firstDay: '2026-12-28',
      lastDay: LAST,
    });
  });

  it('до первого понедельника писать не о чем: прошлого школа не дописывает', () => {
    expect(at(-1).last).toBeUndefined();
    expect(at(-1).week).toBeUndefined();
    expect(at(7 * 24).last?.day).toBe('2027-01-10');
  });

  it('повторяем до следующего понедельника', () => {
    expect(at(7 * 24 - 1).isExpired(LAST)).toBe(false);
    expect(at(7 * 24).isExpired(LAST)).toBe(true);
  });

  it('неделя узнаётся по последнему дню и по понедельнику после неё', () => {
    expect(at(50).spanOf(LAST)).toEqual(SPAN);
    expect(at(50).before('2027-01-04')?.span).toEqual(SPAN);
    expect(at(50).spanOf('не день')).toBeUndefined();
    expect(at(50).before('не день')).toBeUndefined();
  });

  it('шаг, который ждёт polis, держит группу до 5:00, студента — весь понедельник', () => {
    expect(at(4.5).canHoldStream(SPAN)).toBe(true);
    expect(at(5).canHoldStream(SPAN)).toBe(false);
    expect(at(23).canHoldStudent(SPAN)).toBe(true);
    expect(at(24).canHoldStudent(SPAN)).toBe(false);
  });
});
