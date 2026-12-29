import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from '../school-day';
import { StudyWeek } from './study-week';

// Утро недельных сводок: понедельник с 9:00 до 21:00 по школе — и отрезки
// прошедшей недели. Asia/Oral — UTC+5: 9:00 = 04:00 UTC.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Понедельник 28 декабря 2026, 9:00 по школе. */
const NINE = Date.UTC(2026, 11, 28, 4);
const MIDNIGHT = NINE - 9 * HOUR;

const at = (moment: number) => StudyWeek.at(moment, ORAL);

describe('StudyWeek.at — окно сводок', () => {
  it('понедельник: с 9:00, миллисекундой раньше — рано; с 21:00 — поздно', () => {
    expect(at(NINE - 1)).toBeUndefined();
    expect(at(NINE)?.monday).toBe('2026-12-28');
    expect(at(NINE + 12 * HOUR - 1)?.monday).toBe('2026-12-28');
    expect(at(NINE + 12 * HOUR)).toBeUndefined();
  });

  it('в другие дни недели — нет', () => {
    const days = [1, 2, 3, 4, 5, 6].map((n) => at(NINE + n * DAY));

    expect(days).toEqual(Array.from({ length: 6 }, () => undefined));
    expect(at(NINE + 7 * DAY)?.monday).toBe('2027-01-04');
  });
});

describe('StudyWeek.endedBefore — неделя для записей', () => {
  const lastDayAt = (moment: number) =>
    StudyWeek.endedBefore(moment, ORAL).lastDay;

  it('с понедельника 0:00 семь дней — одна; миллисекундой раньше — прежняя', () => {
    expect(lastDayAt(MIDNIGHT - 1)).toBe('2026-12-20');
    expect(lastDayAt(MIDNIGHT)).toBe('2026-12-27');
    expect(lastDayAt(MIDNIGHT + 5 * HOUR)).toBe('2026-12-27');
    expect(lastDayAt(MIDNIGHT + 7 * DAY - 1)).toBe('2026-12-27');
    expect(lastDayAt(MIDNIGHT + 7 * DAY)).toBe('2027-01-03');
  });

  it('та же неделя, что у сводок, и та же — по её последнему дню', () => {
    const { monday, span, days } = StudyWeek.endedBefore(NINE + 3 * DAY, ORAL);

    expect({ monday, span, days }).toEqual({
      monday: '2026-12-28',
      span: { from: MIDNIGHT - 7 * DAY, to: MIDNIGHT },
      days: at(NINE)?.days ?? [],
    });
    expect(StudyWeek.ofLastDay('2026-12-27', ORAL)?.span).toEqual(span);
    expect(StudyWeek.ofLastDay('не день', ORAL)).toBeUndefined();
  });
});

describe('StudyWeek — отрезки', () => {
  it('когда бы прогон ни прошёл, неделя одна: понедельник — воскресенье целиком', () => {
    const span = { from: MIDNIGHT - 7 * DAY, to: MIDNIGHT };

    for (const moment of [NINE, NINE + 11 * HOUR]) {
      expect(at(moment)).toMatchObject({
        firstDay: '2026-12-21',
        lastDay: '2026-12-27',
        span,
        before: { from: span.from - 7 * DAY, to: span.from },
      });
    }
  });

  it('дни недели и предыдущей — по семь суток подряд', () => {
    const week = at(NINE);

    expect(week?.days).toHaveLength(7);
    expect(week?.days[0]).toEqual({
      from: MIDNIGHT - 7 * DAY,
      to: MIDNIGHT - 6 * DAY,
    });
    expect(week?.days.at(-1)).toEqual({ from: MIDNIGHT - DAY, to: MIDNIGHT });
    expect(week?.daysBefore).toHaveLength(7);
    expect(week?.daysBefore.at(-1)).toEqual({
      from: MIDNIGHT - 8 * DAY,
      to: MIDNIGHT - 7 * DAY,
    });
  });
});
