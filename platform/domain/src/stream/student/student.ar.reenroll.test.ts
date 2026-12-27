import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import { StudentAr } from './student.ar';
import { StudentEvents } from './student.events';
import {
  DAY,
  MODULE,
  STREAM,
  STUDENT,
  stored,
  T0,
  USER,
} from './student.fixture';
import type { StudentState } from './student.state';

// Повторная запись в наборе (Ф3 leave-return, spec SC-9, К-11, П-4): ушедший
// до старта записывается снова той же записью — «ушёл» → «зачислен».
// Шагов у ушедшего в наборе нет (`create` — `steps: []`, шаги выдаёт запуск),
// поэтому запись после `reenroll` не отличается от новой: `enrolledAt` —
// момент повторной записи, причина ухода и просьба вернуться сняты, событие
// `enrolled` — то же, что у `create`.

const LEFT_AT = T0 + 2 * DAY;
const AGAIN = T0 + 5 * DAY;

/** Ушёл сам из набора: записи шагов нет, причина ухода — сам. */
const leftInEnrollment = (extra: Partial<StudentState> = {}) =>
  StudentAr.restore(
    stored('abandoned', {
      abandonDetails: { who: 'self', cause: 'voluntary' },
      updatedAt: LEFT_AT,
      ...extra,
    }),
  );

describe('StudentAr.reenroll — снова в наборе', () => {
  it('ушёл → зачислен: enrolledAt — момент повторной записи, причина ухода снята, прежний период помнится', () => {
    const ar = leftInEnrollment();

    expectOk(ar.reenroll(MODULE, AGAIN));

    expect(ar.snapshot()).toEqual(
      stored('enrolled', {
        enrolledAt: AGAIN,
        stays: [
          { from: T0, came: 'unknown', gone: { at: LEFT_AT, by: 'self' } },
          { from: AGAIN, came: 'self' },
        ],
        updatedAt: AGAIN,
        version: 1,
      }),
    );
  });

  it('просьба вернуться в записи (прежняя) — снята', () => {
    const ar = leftInEnrollment({
      returnRequest: { at: LEFT_AT + DAY, leftAt: LEFT_AT },
    });

    expectOk(ar.reenroll(MODULE, AGAIN));

    expect(ar.snapshot().returnRequest).toBeUndefined();
    expect(ar.hasPendingReturn()).toBe(false);
  });

  it('единственное событие enrolled — как при первой записи, модуль от вызывающего', () => {
    const ar = leftInEnrollment();

    expectOk(ar.reenroll(MODULE, AGAIN));

    expect(ar.pullEvents()).toEqual([
      StudentEvents.enrolled.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
        moduleId: MODULE,
      }),
    ]);
  });

  it.each([
    'enrolled',
    'active',
    'advanced',
    'not_advanced',
    'unfinished',
    'requested',
    'declined',
  ] as const)(
    'из %s — STUDENT_NOT_ABANDONED, запись и события не меняются',
    (status) => {
      const ar = StudentAr.restore(stored(status));

      expectErr(ar.reenroll(MODULE, AGAIN), 'STUDENT_NOT_ABANDONED');

      expect(ar.snapshot()).toEqual(stored(status));
      expect(ar.pullEvents()).toEqual([]);
    },
  );
});
