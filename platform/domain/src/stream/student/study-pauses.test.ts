import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from '../school-day';
import type { StudyPause } from './student.state';
import { PauseEndedAnswer, StudyPauses } from './study-pauses';

// Паузы записи: идущая, последняя кончившаяся, дни и остаток за поток —
// одно правило для операции и чтений. Дни — дни школы (Asia/Oral, UTC+5:
// полночь школы — 19:00 UTC накануне).

const DAY = 24 * 60 * 60 * 1000;
const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
/** 1.06 15:00 школы. */
const T0 = Date.UTC(2026, 5, 1, 10);
/** Начало дня школы через `days` дней после 1.06. */
const dayAfter = (days: number) => ORAL.startOfDayAfter(T0, days);

const pause = (extra: Partial<StudyPause> = {}): StudyPause => ({
  takenAt: T0,
  until: dayAfter(14),
  extensions: 0,
  ...extra,
});
const of = (...list: StudyPause[]) => new StudyPauses(list, ORAL);

describe('StudyPauses — идущая и последняя кончившаяся', () => {
  it('до конца срока пауза идёт; кончившейся нет', () => {
    const pauses = of(pause());

    expect(pauses.current(T0 + DAY)).toEqual(pause());
    expect(pauses.lastEnded(T0 + DAY)).toBeUndefined();
  });

  it('срок вышел, а закрыть некому (`ended` нет) — не идёт, кончилась сроком в `until`', () => {
    const pauses = of(pause());

    expect(pauses.current(dayAfter(14))).toBeUndefined();
    expect(pauses.lastEnded(dayAfter(14))).toEqual({
      pause: pause(),
      endedAt: dayAfter(14),
      endedBy: 'term',
    });
  });

  it('кончилась занятием — не идёт, конец из `ended`', () => {
    const ended = pause({ ended: { at: T0 + 2 * DAY, by: 'study' } });
    const pauses = of(ended);

    expect(pauses.current(T0 + 3 * DAY)).toBeUndefined();
    expect(pauses.lastEnded(T0 + 3 * DAY)).toEqual({
      pause: ended,
      endedAt: T0 + 2 * DAY,
      endedBy: 'study',
    });
  });
});

describe('StudyPauses — число, дни и остаток', () => {
  it('пауза по сроку 14 дней — 14 дней, остаток 30 − 14', () => {
    const pauses = of(pause());

    expect(pauses.count()).toBe(1);
    expect(pauses.days()).toBe(14);
    expect(pauses.leftDays(30)).toBe(16);
  });

  it('вернулся на 3-й день — 2 дня паузы (день возвращения — день учёбы)', () => {
    const pauses = of(pause({ ended: { at: T0 + 2 * DAY, by: 'study' } }));

    expect(pauses.days()).toBe(2);
  });

  it('вернулся в день взятия — 1 день: дробление на дни предел не обходит', () => {
    const pauses = of(pause({ ended: { at: T0 + 60_000, by: 'study' } }));

    expect(pauses.days()).toBe(1);
  });

  it('пауз больше срока (срок потока уменьшили) — остаток 0, не меньше', () => {
    expect(of(pause()).leftDays(10)).toBe(0);
  });

  it('пауз нет — число 0, остаток — весь срок', () => {
    const pauses = of();

    expect(pauses.count()).toBe(0);
    expect(pauses.leftDays(30)).toBe(30);
  });

  it('две паузы, первая истекла без `ended`: число 2, дни обеих, идёт вторая', () => {
    const first = pause({ until: dayAfter(7) });
    const second = pause({
      takenAt: dayAfter(9),
      until: dayAfter(12),
    });
    const pauses = of(first, second);

    expect(pauses.count()).toBe(2);
    expect(pauses.days()).toBe(7 + 3);
    expect(pauses.leftDays(30)).toBe(20);
    expect(pauses.current(dayAfter(10))).toEqual(second);
    expect(pauses.lastEnded(dayAfter(10))?.endedBy).toBe('term');
  });
});

describe('StudyPauses.lastDay — последний день паузы', () => {
  it('по сроку: день перед `until`', () => {
    expect(of().lastDay(pause())).toBe('2026-06-14');
  });
});

describe('PauseEndedAnswer — ответ действия, кончившего паузу', () => {
  const answer = new PauseEndedAnswer(ORAL);

  it('пауза кончилась: конец по сроку → последний день школы, прочее как есть', () => {
    expect(
      answer.of({ idleMinutes: 5, pauseEnded: { until: dayAfter(14) } }),
    ).toEqual({ idleMinutes: 5, pauseEnded: { lastDay: '2026-06-14' } });
  });

  it('паузы не было — ответ без `pauseEnded`', () => {
    expect(answer.of({ idleMinutes: 5 })).toEqual({ idleMinutes: 5 });
  });
});
