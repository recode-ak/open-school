import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from '../school-day';
import { PauseEndedAnswer } from './pause-ended-answer';

// Ответ действия, кончившего паузу: конец по сроку → последний день школы
// (Asia/Oral, UTC+5: полночь школы — 19:00 UTC накануне). Что UC отдают его
// на паузе и без неё — тесты `startSession`, `returnSession`.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
/** 1.06 15:00 школы. */
const T0 = Date.UTC(2026, 5, 1, 10);

describe('PauseEndedAnswer — ответ действия, кончившего паузу', () => {
  const answer = new PauseEndedAnswer(ORAL);

  it('пауза кончилась: конец по сроку → последний день школы, прочее как есть', () => {
    expect(
      answer.of({
        idleMinutes: 5,
        pauseEnded: { until: ORAL.startOfDayAfter(T0, 14) },
      }),
    ).toEqual({ idleMinutes: 5, pauseEnded: { lastDay: '2026-06-14' } });
  });
});
