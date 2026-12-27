import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import * as v from 'valibot';
import { StudentAr, StudentView } from './student.ar';
import {
  closedSession,
  DAY,
  input,
  issued,
  MENTOR,
  MODULE,
  STEP_1,
  STUDENT,
  stored,
  T0,
  T1,
} from './student.fixture';
import { StudentState } from './student.state';

const LATER = T0 + 5 * DAY;
const LAST = T0 + 9 * DAY;
const FACTS = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
} as const;

/** Учится 60 дней без занятий, оба предупреждения были — запись пора кончать. */
const LAPSE_AT = T0 + 60 * DAY;
const lapsing = (extra: Partial<StudentState> = {}) =>
  stored('active', {
    activeSince: T0,
    steps: [issued(STEP_1, T0)],
    lapseWarnings: {
      studentAt: T0 + 50 * DAY,
      mentorAt: T0 + 53 * DAY,
    },
    ...extra,
  });

describe('StudentAr: периоды участия', () => {
  it('запись в набор начинает период: пришёл сам', () => {
    const ar = expectOk(
      StudentAr.create({ ...input, entry: 'enrollment' }, T0),
    );
    expect(ar.stays()).toEqual([{ from: T0, came: 'self' }]);
    expect(ar.snapshot().stays).toEqual([{ from: T0, came: 'self' }]);
  });

  it('заявка периода не начинает, отказ — тоже; принятие начинает со своего момента', () => {
    const declined = expectOk(
      StudentAr.create({ ...input, entry: 'request' }, T0),
    );
    expect(declined.stays()).toEqual([]);
    expectOk(declined.decline('мест нет', T1));
    expect(declined.stays()).toEqual([]);

    const approved = expectOk(
      StudentAr.create({ ...input, entry: 'request' }, T0),
    );
    expectOk(approved.approve(STEP_1, MODULE, LATER));
    expect(approved.stays()).toEqual([{ from: LATER, came: 'accepted' }]);
  });

  it('запуск период не трогает', () => {
    const ar = expectOk(
      StudentAr.create({ ...input, entry: 'enrollment' }, T0),
    );
    expectOk(ar.activate(LATER));
    expect(ar.stays()).toEqual([{ from: T0, came: 'self' }]);
  });

  it('уход, новая запись в набор и снова уход — два периода, у каждого свой конец', () => {
    const ar = expectOk(
      StudentAr.create({ ...input, entry: 'enrollment' }, T0),
    );
    expectOk(ar.drop(LATER));
    expectOk(ar.reenroll(MODULE, LAST));
    expect(ar.stays()).toEqual([
      { from: T0, came: 'self', gone: { at: LATER, by: 'self' } },
      { from: LAST, came: 'self' },
    ]);
    expectOk(ar.drop(LAST + DAY));
    expect(ar.stays()).toEqual([
      { from: T0, came: 'self', gone: { at: LATER, by: 'self' } },
      { from: LAST, came: 'self', gone: { at: LAST + DAY, by: 'self' } },
    ]);
  });

  it('ушёл в наборе, запуск выдал шаг позже — конец участия остаётся днём ухода', () => {
    const ar = expectOk(
      StudentAr.create({ ...input, entry: 'enrollment' }, T0),
    );
    expectOk(ar.drop(LATER));
    expectOk(ar.issueStep(STEP_1, LAST));
    expect(ar.endedAt()).toBe(LATER);
  });

  it('возврат ментором — новый период, прежний цел', () => {
    const ar = StudentAr.restore(
      stored('active', {
        activeSince: T0,
        steps: [issued(STEP_1, T0)],
        stays: [{ from: T0, came: 'self' }],
      }),
    );
    expectOk(ar.drop(LATER));
    expectOk(ar.reinstate(STEP_1, LAST));
    expect(ar.stays()).toEqual([
      { from: T0, came: 'self', gone: { at: LATER, by: 'self' } },
      { from: LAST, came: 'accepted' },
    ]);
  });

  it('«перестал учиться» кончает период и помнит дни без занятий на тот момент', () => {
    const ar = StudentAr.restore(
      lapsing({ stays: [{ from: T0, came: 'self' }] }),
    );
    expectOk(ar.recordLapse(LAPSE_AT, FACTS));
    expect(ar.stays()).toEqual([
      {
        from: T0,
        came: 'self',
        gone: { at: LAPSE_AT, by: 'platform', idleDays: 60 },
      },
    ]);
  });

  it('исход модуля период не кончает', () => {
    const ar = StudentAr.restore(
      stored('active', { stays: [{ from: T0, came: 'self' }] }),
    );
    expectOk(ar.complete('advanced', MODULE, MENTOR, T1));
    expect(ar.stays()).toEqual([{ from: T0, came: 'self' }]);
  });
});

describe('StudentAr: периоды прежних записей', () => {
  const past = (
    status: StudentState['status'],
    extra: Partial<StudentState> = {},
  ) => StudentAr.restore(stored(status, extra)).stays();

  it('учится или завершил — один открытый период, как пришёл — неизвестно', () => {
    expect(past('active')).toEqual([{ from: T0, came: 'unknown' }]);
    expect(past('advanced', { updatedAt: LAST })).toEqual([
      { from: T0, came: 'unknown' },
    ]);
  });

  it('заявка и отказ — периодов нет', () => {
    expect(past('requested')).toEqual([]);
    expect(past('declined')).toEqual([]);
  });

  it.each([
    [
      'день помнит просьба вернуться',
      { returnRequest: { at: LAST, leftAt: LATER } },
    ],
    [
      'день помнит занятие, закрытое уходом',
      {
        studySessions: [closedSession(LATER - 60_000, LATER, 'record_closed')],
      },
    ],
    [
      'занятие закрыл и прежний исход — уход последний',
      {
        studySessions: [
          closedSession(T0, T1, 'record_closed'),
          closedSession(LATER - 60_000, LATER, 'record_closed'),
        ],
      },
    ],
    [
      'день помнит пауза, кончившаяся уходом',
      {
        pauses: [
          {
            takenAt: T1,
            until: LAST,
            extensions: 0,
            ended: { at: LATER, by: 'left' },
          },
        ],
      },
    ],
  ] satisfies [string, Partial<StudentState>][])('ушёл: %s', (_, extra) => {
    expect(
      past('abandoned', {
        updatedAt: LAST,
        abandonDetails: { who: 'self', cause: 'voluntary' },
        ...extra,
      }),
    ).toEqual([{ from: T0, came: 'unknown', gone: { at: LATER, by: 'self' } }]);
  });

  it('ушёл, день не запомнен — последняя перемена записи', () => {
    expect(
      past('abandoned', {
        updatedAt: LAST,
        abandonDetails: { who: 'mentor', cause: 'by_mentor' },
      }),
    ).toEqual([
      { from: T0, came: 'unknown', gone: { at: LAST, by: 'mentor' } },
    ]);
  });

  it('прошлый уход до возврата днём последнего ухода не становится', () => {
    expect(
      past('abandoned', {
        activeSince: LATER,
        updatedAt: LAST,
        // Занятие закрыто в самый миг возврата — тоже от прошлого ухода.
        studySessions: [closedSession(T0, LATER, 'record_closed')],
      }),
    ).toEqual([
      { from: T0, came: 'unknown', gone: { at: LAST, by: 'unknown' } },
    ]);
  });

  it('перемена прежней записи сохраняет восстановленный период', () => {
    const ar = StudentAr.restore(
      stored('abandoned', {
        updatedAt: LATER,
        abandonDetails: { who: 'self', cause: 'voluntary' },
      }),
    );
    expectOk(ar.reinstate(STEP_1, LAST));
    expect(ar.snapshot().stays).toEqual([
      { from: T0, came: 'unknown', gone: { at: LATER, by: 'self' } },
      { from: LAST, came: 'accepted' },
    ]);
  });
});

describe('StudentAr: кто поставил исход', () => {
  it('исход и его смена помнят человека', () => {
    const ar = StudentAr.restore(stored('active'));
    expectOk(ar.complete('advanced', MODULE, MENTOR, T1));
    expect(ar.snapshot().outcomeBy).toBe(MENTOR);
    expectOk(ar.complete('unfinished', MODULE, STUDENT, LATER));
    expect(ar.snapshot().outcomeBy).toBe(STUDENT);
  });

  it('повтор того же исхода человека не меняет', () => {
    const ar = StudentAr.restore(stored('advanced', { outcomeBy: MENTOR }));
    expectOk(ar.complete('advanced', MODULE, STUDENT, T1));
    expect(ar.snapshot().outcomeBy).toBe(MENTOR);
  });
});

describe('Память о периодах и форма записи', () => {
  it('прежняя запись читается, новая — тоже', () => {
    expect(v.safeParse(StudentState, stored('active')).success).toBe(true);
    expect(
      v.safeParse(
        StudentState,
        stored('abandoned', {
          outcomeBy: MENTOR,
          stays: [
            {
              from: T0,
              came: 'accepted',
              gone: { at: T1, by: 'platform', idleDays: 30 },
            },
          ],
        }),
      ).success,
    ).toBe(true);
  });

  it('наружу периоды и автор исхода не отдаются', () => {
    const ar = StudentAr.restore(
      stored('advanced', {
        outcomeBy: MENTOR,
        stays: [{ from: T0, came: 'self' }],
      }),
    );
    expect(ar.view()).not.toHaveProperty('stays');
    expect(ar.view()).not.toHaveProperty('outcomeBy');
    expect(Object.keys(StudentView.pipe[0].entries)).not.toContain('stays');
    expect(Object.keys(StudentView.pipe[0].entries)).not.toContain('outcomeBy');
  });
});
