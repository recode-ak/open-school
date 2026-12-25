import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from '../school-day';
import { StreamAr } from './stream.ar';
import { stored } from './stream.fixture';
import type { StreamState } from './stream.state';

// «Пора запустить» — одно правило потока для задания дня старта, сверки,
// реакции на перенос и признака чтения: поток в наборе и наступил момент
// «пора» — первый момент `START_DUE_AT` (04:00 UTC) не раньше начала дня
// старта по зоне школы. Asia/Oral — UTC+5 круглый год: 04:00 UTC = 09:00
// школы, полночь школы = 19:00 UTC накануне.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const TOKYO = new SchoolDay(LocalZone.of('Asia/Tokyo'));
const CARACAS = new SchoolDay(LocalZone.of('America/Caracas'));

const HOUR = 3_600_000;
/** Старт 01.09.2026 в 19:00 школы. */
const START_EVENING = Date.UTC(2026, 8, 1, 14);
/** Старт 01.09.2026 в 08:00 школы — раньше 09:00. */
const START_MORNING = Date.UTC(2026, 8, 1, 3);
/** 09:00 школы в день старта (04:00 UTC). */
const DUE = Date.UTC(2026, 8, 1, 4);

const streamOf = (
  startDate: number,
  status: StreamState['status'] = 'enrollment',
) => StreamAr.restore(stored(status, { startDate }));

describe('StreamAr.isStartDue — «пора запустить»', () => {
  it('день до старта — не пора', () => {
    expect(
      streamOf(START_EVENING).isStartDue(ORAL, DUE - 24 * HOUR),
    ).toBeFalse();
  });

  it.each([
    ['в 19:00', START_EVENING],
    ['в 08:00 — раньше 09:00', START_MORNING],
  ])(
    'старт %s: в день старта до 09:00 школы — не пора, с 09:00 — пора',
    (_, start) => {
      const stream = streamOf(start);

      expect(stream.isStartDue(ORAL, DUE - 1)).toBeFalse();
      expect(stream.isStartDue(ORAL, DUE)).toBeTrue();
    },
  );

  it('день после старта — пора', () => {
    expect(
      streamOf(START_EVENING).isStartDue(ORAL, DUE + 24 * HOUR),
    ).toBeTrue();
  });

  it.each(['active', 'completed', 'archived'] as const)(
    'поток не в наборе (%s) — не пора',
    (status) => {
      expect(
        streamOf(START_EVENING, status).isStartDue(ORAL, DUE + 24 * HOUR),
      ).toBeFalse();
    },
  );

  it('день старта — по зоне школы: старт в 00:30 школы (19:30 UTC накануне) — пора в 09:00 школы того же дня', () => {
    const stream = streamOf(Date.UTC(2026, 7, 31, 19, 30));

    expect(stream.isStartDue(ORAL, DUE - 1)).toBeFalse();
    expect(stream.isStartDue(ORAL, DUE)).toBeTrue();
  });

  it('зона школы не UTC+5 — пора с первого 04:00 UTC в день старта школы (13:00 в Токио), раньше — нет', () => {
    // Старт 01.09.2026 в 19:00 Токио; день старта начинается в 15:00 UTC 31.08.
    const stream = streamOf(Date.UTC(2026, 8, 1, 10));

    expect(stream.isStartDue(TOKYO, DUE - 1)).toBeFalse();
    expect(stream.isStartDue(TOKYO, DUE)).toBeTrue();
  });
});

describe('StreamAr.startDueAt — момент «пора»', () => {
  it('09:00 школы в день старта — с какого момента задача ждёт', () => {
    expect(streamOf(START_EVENING).startDueAt(ORAL)).toBe(DUE);
    expect(streamOf(START_MORNING).startDueAt(ORAL)).toBe(DUE);
  });

  it('день старта начинается ровно в 04:00 UTC (школа в UTC−4) — «пора» с начала дня, а не сутками позже', () => {
    // Старт 01.09.2026 в 19:00 Каракаса; полночь Каракаса — 04:00 UTC.
    const stream = streamOf(Date.UTC(2026, 8, 1, 23));

    expect(stream.startDueAt(CARACAS)).toBe(DUE);
  });
});

describe('StreamAr.startDue — «пора» сегодня или день старта прошёл', () => {
  it('до момента «пора» — нет', () => {
    expect(streamOf(START_EVENING).startDue(ORAL, DUE - 1)).toBeUndefined();
  });

  it('в день старта после 09:00 школы — today', () => {
    expect(streamOf(START_EVENING).startDue(ORAL, DUE)).toBe('today');
  });

  it('день старта прошёл (с полуночи школы) — past', () => {
    const nextDay = Date.UTC(2026, 8, 1, 19);

    expect(streamOf(START_EVENING).startDue(ORAL, nextDay - 1)).toBe('today');
    expect(streamOf(START_EVENING).startDue(ORAL, nextDay)).toBe('past');
  });

  it('поток не в наборе — нет', () => {
    expect(
      streamOf(START_EVENING, 'active').startDue(ORAL, DUE + 24 * HOUR),
    ).toBeUndefined();
  });
});
