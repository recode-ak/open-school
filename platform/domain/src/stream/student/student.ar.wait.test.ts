import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { StudentAr } from './student.ar';
import {
  completed,
  DAY,
  issued,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  stored,
  T0,
  USER,
} from './student.fixture';
import type { StudentState } from './student.state';

// Весть ждущему (п2 Ф2, SC-4, К-10): ментору напомнили о деле записи —
// заявке в поток, просьбе вернуться или итоге. Ждёт ли запись и сколько —
// решает агрегат (`noticeWait`), реакция только проводит: ждёт —
// `waitNoticed` с днями от «ждёт с» вниз; уже не ждёт — ничего.

const HOUR = 60 * 60 * 1000;
const AT = T0 + 20 * DAY;
const REF = { studentId: STUDENT, userId: USER, streamId: STREAM };

const record = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentAr.restore(stored(status, extra));

/** Заявка в идущий поток, поданная `T0` (момент подачи — `enrolledAt`). */
const requested = () => record('requested');

/** Ушедший с ждущей просьбой вернуться от `asked`. */
const asking = (asked: number, extra: Partial<StudentState> = {}) =>
  record('abandoned', {
    abandonDetails: { who: 'self', cause: 'voluntary' },
    returnRequest: { at: asked, leftAt: T0 + DAY },
    ...extra,
  });

/** Прошёл программу `done` (последняя отметка шага). */
const finished = (done: number) =>
  record('active', {
    currentStepId: STEP_2,
    steps: [completed(STEP_1, T0, T0 + DAY), completed(STEP_2, T0, done)],
  });

describe('StudentAr.noticeWait — заявка в поток', () => {
  it('заявка ждёт, первое напоминание — waitNoticed с first и днями от подачи', () => {
    const student = requested();

    expect(
      expectOk(student.noticeWait('enrollment', true, false, T0 + 4 * DAY)),
    ).toBe('noticed');

    expect(student.pullEvents()).toEqual([
      {
        name: 'stream.student.waitNoticed',
        payload: { ...REF, what: 'enrollment', first: true, days: 4 },
      },
    ]);
  });

  it('повтор — first: false, дни вниз (10 сут 23 ч → 10)', () => {
    const student = requested();

    expectOk(
      student.noticeWait('enrollment', false, false, T0 + 11 * DAY - HOUR),
    );

    expect(student.pullEvents()).toEqual([
      {
        name: 'stream.student.waitNoticed',
        payload: { ...REF, what: 'enrollment', first: false, days: 10 },
      },
    ]);
  });

  it.each([
    ['заявка принята', () => record('active', { steps: [issued(STEP_1, T0)] })],
    ['заявка отклонена', () => record('declined', { declineReason: 'нет' })],
  ])('%s до реакции — unchanged, событий и изменений нет', (_, make) => {
    const student = make();
    const before = student.snapshot();

    expect(expectOk(student.noticeWait('enrollment', true, false, AT))).toBe(
      'unchanged',
    );

    expect(student.pullEvents()).toEqual([]);
    expect(student.snapshot()).toEqual(before);
  });
});

describe('StudentAr.noticeWait — просьба вернуться', () => {
  it('просьба ждёт — waitNoticed «return», дни от подачи просьбы', () => {
    const student = asking(T0 + 10 * DAY);

    expectOk(student.noticeWait('return', true, false, T0 + 13 * DAY));

    expect(student.pullEvents()).toEqual([
      {
        name: 'stream.student.waitNoticed',
        payload: { ...REF, what: 'return', first: true, days: 3 },
      },
    ]);
  });

  it('повторная просьба после отказа — дни от новой просьбы', () => {
    const student = asking(T0 + 10 * DAY, {
      returnRequest: {
        at: T0 + 10 * DAY,
        leftAt: T0 + DAY,
        declined: { at: T0 + 5 * DAY, reason: 'позже' },
      },
    });

    expectOk(student.noticeWait('return', true, false, T0 + 14 * DAY));

    expect(student.pullEvents()).toEqual([
      {
        name: 'stream.student.waitNoticed',
        payload: { ...REF, what: 'return', first: true, days: 4 },
      },
    ]);
  });

  it('просьбу отклонили до реакции — unchanged, событий нет', () => {
    const student = asking(T0 + 10 * DAY, {
      returnRequest: {
        at: T0 + 10 * DAY,
        leftAt: T0 + DAY,
        declined: { at: T0 + 12 * DAY, reason: 'позже' },
      },
    });

    expect(expectOk(student.noticeWait('return', true, false, AT))).toBe(
      'unchanged',
    );
    expect(student.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.noticeWait — итог', () => {
  it('ждёт итога — waitNoticed «outcome», дни от конца программы', () => {
    const student = finished(T0 + 5 * DAY);

    expectOk(student.noticeWait('outcome', true, true, T0 + 8 * DAY));

    expect(student.pullEvents()).toEqual([
      {
        name: 'stream.student.waitNoticed',
        payload: { ...REF, what: 'outcome', first: true, days: 3 },
      },
    ]);
  });

  it('итог поставлен до реакции — unchanged, событий нет', () => {
    const student = record('advanced', {
      steps: [completed(STEP_1, T0, T0 + 5 * DAY)],
    });

    expect(expectOk(student.noticeWait('outcome', true, false, AT))).toBe(
      'unchanged',
    );
    expect(student.pullEvents()).toEqual([]);
  });
});
