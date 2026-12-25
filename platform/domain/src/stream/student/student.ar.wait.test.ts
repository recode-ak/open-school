import { describe, expect, it } from 'bun:test';
import { StudentAr } from './student.ar';
import {
  completed,
  DAY,
  issued,
  STEP_1,
  STEP_2,
  stored,
  T0,
} from './student.fixture';
import type { StudentState } from './student.state';

// Весть ждущему (п2 Ф2, SC-4, К-10): ментору напомнили о задаче записи —
// заявке в поток, просьбе вернуться или итоге. Ждёт ли запись и сколько
// полных суток — вопрос агрегата без изменения состояния (`waitDays`):
// получателей вести выбирает по нему чтение `listCaseWaiters`, дни — чтение
// `getStudentWait`; запись не пишется (ревью Ф2, V1/V8).

const HOUR = 60 * 60 * 1000;
const AT = T0 + 20 * DAY;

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

/** Вопрос не меняет запись: ни событий, ни новой версии. */
const askedQuietly = (student: StudentAr, before: StudentState) => {
  expect(student.pullEvents()).toEqual([]);
  expect(student.snapshot()).toEqual(before);
};

describe('StudentAr.waitDays — заявка в поток', () => {
  it('заявка ждёт — полные сутки от подачи, запись не меняется', () => {
    const student = requested();
    const before = student.snapshot();

    expect(student.waitDays('enrollment', false, T0 + 4 * DAY)).toBe(4);

    askedQuietly(student, before);
  });

  it('дни вниз (10 сут 23 ч → 10)', () => {
    expect(
      requested().waitDays('enrollment', false, T0 + 11 * DAY - HOUR),
    ).toBe(10);
  });

  it.each([
    ['заявка принята', () => record('active', { steps: [issued(STEP_1, T0)] })],
    ['заявка отклонена', () => record('declined', { declineReason: 'нет' })],
  ])('%s — не ждёт', (_, make) => {
    expect(make().waitDays('enrollment', false, AT)).toBeUndefined();
  });
});

describe('StudentAr.waitDays — просьба вернуться', () => {
  it('просьба ждёт — дни от подачи просьбы', () => {
    expect(asking(T0 + 10 * DAY).waitDays('return', false, T0 + 13 * DAY)).toBe(
      3,
    );
  });

  it('повторная просьба после отказа — дни от новой просьбы', () => {
    const student = asking(T0 + 10 * DAY, {
      returnRequest: {
        at: T0 + 10 * DAY,
        leftAt: T0 + DAY,
        declined: { at: T0 + 5 * DAY, reason: 'позже' },
      },
    });

    expect(student.waitDays('return', false, T0 + 14 * DAY)).toBe(4);
  });

  it('просьбу отклонили — не ждёт', () => {
    const student = asking(T0 + 10 * DAY, {
      returnRequest: {
        at: T0 + 10 * DAY,
        leftAt: T0 + DAY,
        declined: { at: T0 + 12 * DAY, reason: 'позже' },
      },
    });

    expect(student.waitDays('return', false, AT)).toBeUndefined();
  });
});

describe('StudentAr.waitDays — итог', () => {
  it('ждёт итога — дни от конца программы', () => {
    expect(finished(T0 + 5 * DAY).waitDays('outcome', true, T0 + 8 * DAY)).toBe(
      3,
    );
  });

  it('по снимку потока итога не ждёт (`awaitsOutcome` нет) — не ждёт', () => {
    expect(
      finished(T0 + 5 * DAY).waitDays('outcome', false, T0 + 8 * DAY),
    ).toBeUndefined();
  });

  it('итог поставлен — не ждёт', () => {
    const student = record('advanced', {
      steps: [completed(STEP_1, T0, T0 + 5 * DAY)],
    });

    expect(student.waitDays('outcome', false, AT)).toBeUndefined();
  });
});
