import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from '../school-day';
import { StudyEvening } from './study-evening';

// Вечер сводок: окно с 22:00 до полуночи по школе и отрезки, по которым
// считается день. Asia/Oral — UTC+5: 22:00 = 17:00 UTC, полночь = 19:00 UTC.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** 29 декабря 2026, 22:00 по школе. */
const TEN = Date.UTC(2026, 11, 29, 17);
const MIDNIGHT = TEN + 2 * HOUR;

const at = (moment: number) => StudyEvening.at(moment, ORAL);

describe('StudyEvening.at — окно сводок', () => {
  it('22:00 — вечер начался, миллисекундой раньше — ещё нет', () => {
    expect(at(TEN - 1)).toBeUndefined();
    expect(at(TEN)?.day).toBe('2026-12-29');
  });

  it('последняя миллисекунда дня — ещё вечер, полночь — уже нет: вчерашнюю сводку не шлём', () => {
    expect(at(MIDNIGHT - 1)?.day).toBe('2026-12-29');
    expect(at(MIDNIGHT)).toBeUndefined();
  });
});

describe('StudyEvening — отрезки дня', () => {
  it('когда бы прогон ни прошёл, отрезки одни: сегодня — до 22:00, вчера — целиком и двумя частями', () => {
    const evening = at(TEN + 75 * 60 * 1000);

    expect(evening).toMatchObject({
      day: '2026-12-29',
      yesterday: '2026-12-28',
      today: { from: MIDNIGHT - DAY, to: TEN },
      yesterdayBeforeSummary: { from: MIDNIGHT - 2 * DAY, to: TEN - DAY },
      yesterdayLate: { from: TEN - DAY, to: MIDNIGHT - DAY },
      yesterdayWhole: { from: MIDNIGHT - 2 * DAY, to: MIDNIGHT - DAY },
    });
  });

  it('прошлые дни среднего — 28 полных суток подряд до сегодняшнего', () => {
    const days = at(TEN)?.pastDays ?? [];

    expect(days).toHaveLength(28);
    expect(days[0]).toEqual({ from: MIDNIGHT - 2 * DAY, to: MIDNIGHT - DAY });
    expect(days[27]).toEqual({
      from: MIDNIGHT - 29 * DAY,
      to: MIDNIGHT - 28 * DAY,
    });
  });
});
