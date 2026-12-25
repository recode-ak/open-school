import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { expectErr, expectOk } from 'dmg-core/testing';
import { SchoolDay } from '../school-day';
import { StudentAr } from './student.ar';
import { StudentEvents } from './student.events';
import {
  closedSession,
  DAY,
  issued,
  STEP_1,
  STREAM,
  STUDENT,
  stored,
  T0,
  USER,
} from './student.fixture';
import type { StudentState } from './student.state';
import type { InactivityFacts } from './student.types';
import type { PauseMentorTold } from './study-pauses.types';

// Пауза в учёбе, Ф3: ментору о паузе — по порогу (правило 11). День задачи
// ментору без паузы — обход, в который без неё пришла бы задача «не
// занимается». Дни — дни школы Asia/Oral (UTC+5): T0 — 1.06 15:00 школы,
// начало дня школы — 19:00 UTC, обход простоя — 04:00 UTC (09:00 школы).
// Студент молчит с T0: 7 полных суток — 8.06 15:00, обход — 9.06 09:00,
// день задачи — 9 июня.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };

/** Простой идёт: поток идёт, итога не ждёт; срок потока 30. */
const LEARNING: InactivityFacts = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
};

/** День задачи ментору без паузы у записи, молчащей с T0. */
const CASE_DAY = '2026-06-09';

/** Взятие паузы — 3.06 15:00 школы, третий день молчания. */
const AT = T0 + 2 * DAY;

/** Запись молчит с T0 (шаг выдан в T0); `extra` перекрывает поля. */
const silent = (extra: Partial<StudentState> = {}) =>
  StudentAr.restore(
    stored('active', { steps: [issued(STEP_1, T0)], ...extra }),
  );

/** События записи: имя и payload. */
const pull = (ar: StudentAr) =>
  ar.pullEvents().map((e): [string, unknown] => [e.name, e.payload]);

describe('StudentAr.takePause — ментору о паузе по порогу (правило 11)', () => {
  it('последний день — за день до дня задачи: ментору ничего, конец не помнится', () => {
    const ar = silent();

    const taken = expectOk(ar.takePause({ days: 6 }, LEARNING, ORAL, AT));

    expect(taken.lastDay).toBe('2026-06-08');
    expect(taken).toMatchObject({ mentor: 'none' });
    expect(pull(ar).map(([name]) => name)).toEqual([
      StudentEvents.pauseTaken.name,
    ]);
    expect(ar.snapshot().pauses).toEqual([
      { takenAt: AT, until: taken.until, extensions: 0 },
    ]);
  });

  it('последний день — день задачи: одно сообщение «впервые», конец помнится', () => {
    const ar = silent();

    const taken = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, AT));

    expect(taken).toMatchObject({ lastDay: CASE_DAY, mentor: 'first' });
    const events = pull(ar);
    expect(events.map(([name]) => name)).toEqual([
      StudentEvents.pauseTaken.name,
      StudentEvents.pauseReported.name,
    ]);
    expect(events[1]?.[1]).toEqual({
      ...ids,
      lastDay: CASE_DAY,
      told: 'first',
      number: 1,
      extensions: 0,
    });
    expect(ar.snapshot().pauses).toEqual([
      {
        takenAt: AT,
        until: taken.until,
        extensions: 0,
        mentorToldUntil: taken.until,
      },
    ]);
  });
});

/** Взял паузу на `days` дней в AT; события взятия сняты. */
const pausedFor = (days: number, extra: Partial<StudentState> = {}) => {
  const ar = silent(extra);
  const taken = expectOk(ar.takePause({ days }, LEARNING, ORAL, AT));
  ar.pullEvents();
  return { ar, taken };
};

/** Продление идущей паузы на `days` дней в `at`. */
const extend = (ar: StudentAr, days: number, at: number) =>
  expectOk(
    ar.takePause(
      { days, seenUntil: ar.snapshot().pauses?.at(-1)?.until },
      LEARNING,
      ORAL,
      at,
    ),
  );

describe('StudentAr.takePause — продление и порог ментора', () => {
  it('продление ниже порога — ментору ничего', () => {
    const { ar } = pausedFor(2);

    const extended = extend(ar, 2, AT + DAY);

    expect(extended).toMatchObject({ lastDay: '2026-06-06', mentor: 'none' });
    expect(pull(ar).map(([name]) => name)).toEqual([
      StudentEvents.pauseExtended.name,
    ]);
  });

  it('продление, которое довело паузу до дня задачи, — сообщение «впервые», без прежнего дня', () => {
    const { ar } = pausedFor(2);

    const extended = extend(ar, 5, AT + DAY);

    expect(extended).toMatchObject({ lastDay: CASE_DAY, mentor: 'first' });
    expect(pull(ar)[1]).toEqual([
      StudentEvents.pauseReported.name,
      { ...ids, lastDay: CASE_DAY, told: 'first', number: 1, extensions: 1 },
    ]);
  });

  it('продление после сообщения — сдвиг: прежний день сообщён, конец помнится новый; повтор — второе продление', () => {
    const { ar, taken } = pausedFor(7);

    const first = extend(ar, 7, AT + DAY);
    const second = extend(ar, 7, AT + 2 * DAY);

    expect(first.mentor).toBe('moved');
    expect(second.mentor).toBe('moved');
    const reported = pull(ar).filter(
      ([name]) => name === StudentEvents.pauseReported.name,
    );
    expect(reported).toEqual([
      [
        StudentEvents.pauseReported.name,
        {
          ...ids,
          lastDay: first.lastDay,
          told: 'moved',
          toldLastDay: taken.lastDay,
          number: 1,
          extensions: 1,
        },
      ],
      [
        StudentEvents.pauseReported.name,
        {
          ...ids,
          lastDay: second.lastDay,
          told: 'moved',
          toldLastDay: first.lastDay,
          number: 1,
          extensions: 2,
        },
      ],
    ]);
    expect(ar.snapshot().pauses?.[0]?.mentorToldUntil).toBe(second.until);
  });
});

describe('StudentAr.takePause — снова после занятия, ментору сообщено', () => {
  const HOUR = 60 * 60 * 1000;
  const told = ORAL.startOfDayAfter(AT, 7);
  const studied = AT + 2 * DAY;
  const record = () =>
    silent({
      studySessions: [closedSession(studied, studied + HOUR, 'self')],
      pauses: [
        {
          takenAt: AT,
          until: told,
          extensions: 0,
          mentorToldUntil: told,
          ended: { at: studied, by: 'study' },
        },
      ],
    });
  const at = studied + 2 * HOUR;

  it('«как было» — конец прежний, ментору ничего', () => {
    const ar = record();

    const again = expectOk(
      ar.takePause({ asBefore: true, seenUntil: told }, LEARNING, ORAL, at),
    );

    expect(again).toMatchObject({ until: told, mentor: 'none' });
    expect(pull(ar).map(([name]) => name)).toEqual([
      StudentEvents.pauseExtended.name,
    ]);
  });

  it('от сегодня раньше сообщённого и ниже порога — сдвиг: ментору прежний день', () => {
    const ar = record();

    const sooner = expectOk(
      ar.takePause({ days: 1, seenUntil: told }, LEARNING, ORAL, at),
    );

    expect(sooner).toMatchObject({ lastDay: '2026-06-05', mentor: 'moved' });
    expect(pull(ar)[1]).toEqual([
      StudentEvents.pauseReported.name,
      {
        ...ids,
        lastDay: '2026-06-05',
        told: 'moved',
        toldLastDay: CASE_DAY,
        number: 1,
        extensions: 1,
      },
    ]);
  });
});

describe('StudentAr.takePause — новая пауза в том же простое', () => {
  // Первая пауза 2–3 июня кончилась сроком, студент не вернулся: день задачи
  // ментору — через 2 полных дня после её конца (6 июня), а не 9 июня.
  const first = {
    takenAt: T0 + DAY,
    until: ORAL.startOfDayAfter(T0 + DAY, 2),
    extensions: 0,
    ended: { at: ORAL.startOfDayAfter(T0 + DAY, 2), by: 'term' as const },
  };
  const at = T0 + 4 * DAY;

  it('последний день — до дня задачи после прошлой паузы: ментору ничего', () => {
    const ar = silent({ pauses: [first] });

    const taken = expectOk(ar.takePause({ days: 1 }, LEARNING, ORAL, at));

    expect(taken).toMatchObject({ lastDay: '2026-06-05', mentor: 'none' });
  });

  it('последний день — день задачи после прошлой паузы: «впервые», прошлая пауза названа', () => {
    const ar = silent({ pauses: [first] });

    const taken = expectOk(ar.takePause({ days: 2 }, LEARNING, ORAL, at));

    expect(taken.mentor).toBe('first');
    expect(pull(ar)[1]).toEqual([
      StudentEvents.pauseReported.name,
      {
        ...ids,
        lastDay: '2026-06-06',
        told: 'first',
        number: 2,
        extensions: 0,
        previousLastDay: '2026-06-03',
      },
    ]);
  });
});

/** Отметка обхода «ментору сообщено» в `sentAt`. */
const mentorNotice = (sentAt: number) => ({
  kind: 'inactivity_warn_mentor' as const,
  sentAt,
});

/** Payload `pauseReported` после взятия паузы на день в `at`. */
const reportedOnDay = (ar: StudentAr, at: number) => {
  expectOk(ar.takePause({ days: 1 }, LEARNING, ORAL, at));
  return pull(ar)[1]?.[1];
};

describe('StudentAr.takePause — что было у ментора до паузы', () => {
  const noticed = T0 + 8 * DAY;
  const at = T0 + 9 * DAY;

  it('задача «не занимается» ждёт — пауза на день: «впервые», когда ментору сообщено о простое', () => {
    const ar = silent({ notices: [mentorNotice(noticed)] });

    expect(reportedOnDay(ar, at)).toMatchObject({
      told: 'first',
      idleNoticedAt: noticed,
    });
  });

  it('«Напомнить позже» действует, задача не ждёт — «впервые» без отметки о задаче', () => {
    const ar = silent({
      notices: [mentorNotice(noticed)],
      mentorKeep: { at: noticed + DAY / 2 },
    });

    const payload = reportedOnDay(ar, at);

    expect(payload).toMatchObject({ told: 'first' });
    expect(payload).not.toHaveProperty('idleNoticedAt');
  });

  it('ментору было предупреждение о записи — обещанный день записи, тот же, что в прогнозе до паузы', () => {
    const late = T0 + 33 * DAY;
    const ar = silent({
      notices: [mentorNotice(noticed)],
      lapseWarnings: { studentAt: T0 + 30 * DAY, mentorAt: T0 + 32 * DAY },
    });
    const recordAt = ar.lapseOutlook(late, LEARNING)?.recordAt;

    expect(recordAt).toBeDefined();
    expect(reportedOnDay(ar, late)).toMatchObject({ recordWasAt: recordAt });
  });

  it('предупреждение было только студенту — обещанной ментору записи нет', () => {
    const late = T0 + 31 * DAY;
    const ar = silent({
      notices: [mentorNotice(noticed)],
      lapseWarnings: { studentAt: T0 + 30 * DAY },
    });

    expect(reportedOnDay(ar, late)).not.toHaveProperty('recordWasAt');
  });
});

describe('StudentAr.takePause — запись без начала простоя (N3)', () => {
  // Нет шагов и activeSince: обход считает дни от зачисления (29 мая) —
  // день задачи ментору 6 июня; так же и порог паузы.
  const record = () =>
    StudentAr.restore(stored('active', { enrolledAt: T0 - 3 * DAY }));

  it.each<[number, PauseMentorTold]>([
    [3, 'none'],
    [4, 'first'],
  ])('пауза на %i дн. от 3 июня — %s', (days, mentor) => {
    expect(
      expectOk(record().takePause({ days }, LEARNING, ORAL, AT)).mentor,
    ).toBe(mentor);
  });
});

describe('StudentAr.pauseMentor — с какого дня паузы ментору сообщат, тем же правилом', () => {
  it('день из чтения — первый, с которого взятие сообщается', () => {
    const { mentorFromLastDay } =
      silent().pauseMentor(AT, LEARNING, ORAL) ?? {};
    const lastDayOf = (days: number) => {
      const ar = silent();
      const taken = expectOk(ar.takePause({ days }, LEARNING, ORAL, AT));
      return [taken.lastDay, taken.mentor];
    };

    expect(mentorFromLastDay).toBe(CASE_DAY);
    expect(lastDayOf(7)).toEqual([CASE_DAY, 'first']);
    expect(lastDayOf(6)).toEqual(['2026-06-08', 'none']);
  });

  it('ментору уже сообщено о простое — с сегодня', () => {
    const ar = silent({ notices: [mentorNotice(T0 + 8 * DAY)] });

    expect(ar.pauseMentor(T0 + 9 * DAY, LEARNING, ORAL)).toEqual({
      mentorFromLastDay: '2026-06-10',
    });
  });

  it('на паузе, о которой сообщено, — и сообщённый день', () => {
    const { ar, taken } = pausedFor(7);

    expect(ar.pauseMentor(AT + DAY, LEARNING, ORAL)).toEqual({
      mentorFromLastDay: CASE_DAY,
      mentorToldLastDay: taken.lastDay,
    });
  });

  it('паузу взять нельзя — нет', () => {
    const ar = silent();

    expect(
      ar.pauseMentor(AT, { ...LEARNING, awaitsOutcome: true }, ORAL),
    ).toBeUndefined();
  });
});

describe('StudentAr.idleState — когда узнает ментор, и без паузы', () => {
  it('без паузы — обход 7-го дня без занятий', () => {
    // обход дня задачи — 09:00 школы, через 9 ч после начала дня
    const dayStart = ORAL.startOf(CASE_DAY) ?? Number.NaN;
    expect(silent().idleState(AT, LEARNING).mentorLearnsAt).toBe(
      dayStart + 9 * 60 * 60 * 1000,
    );
  });

  it('ментору уже сообщено — нет', () => {
    const ar = silent({ notices: [mentorNotice(T0 + 8 * DAY)] });

    expect(ar.idleState(T0 + 9 * DAY, LEARNING)).not.toHaveProperty(
      'mentorLearnsAt',
    );
  });
});

describe('StudentAr.keep — на паузе решать не о чем', () => {
  const noticed = T0 + 8 * DAY;
  const paused = (facts = LEARNING) => {
    const ar = silent({ notices: [mentorNotice(noticed)] });
    const taken = expectOk(
      ar.takePause({ days: 7 }, facts, ORAL, noticed + DAY),
    );
    return { ar, taken };
  };

  it('пауза идёт — ON_PAUSE с последним днём паузы', () => {
    const { ar, taken } = paused();

    const refused = expectErr(
      ar.keep(undefined, LEARNING, ORAL, noticed + 2 * DAY),
      'STUDENT_ON_PAUSE',
    );

    expect(refused.payload).toEqual({ lastDay: taken.lastDay });
  });

  it('пауза идёт, а программа пройдена — отказ «ждёт итога» раньше', () => {
    const { ar } = paused();

    expectErr(
      ar.keep(
        undefined,
        { ...LEARNING, awaitsOutcome: true },
        ORAL,
        noticed + 2 * DAY,
      ),
      'STUDENT_AWAITS_OUTCOME',
    );
  });

  it('пауза кончилась сроком — не ON_PAUSE: ментору ещё не сообщено', () => {
    const { ar, taken } = paused();

    expectErr(
      ar.keep(undefined, LEARNING, ORAL, taken.until + DAY),
      'STUDENT_IDLE_RESUMED',
    );
  });
});

describe('StudentAr.takePause — день после паузы, о которой ментору не сообщали', () => {
  // Пауза 3–4 июня кончилась сроком; 5 июня — продление той же паузы. Порог
  // — без неё самой: 7-й день от начала простоя (9 июня), а не 2 дня после
  // её конца.
  const until = ORAL.startOfDayAfter(AT, 2);
  const ended = () =>
    silent({
      pauses: [
        {
          takenAt: AT,
          until,
          extensions: 0,
          ended: { at: until, by: 'term' },
        },
      ],
    });
  const at = T0 + 4 * DAY;

  it.each<[number, string, PauseMentorTold]>([
    [4, '2026-06-08', 'none'],
    [5, CASE_DAY, 'first'],
  ])('продление на %i дн. — по %s: %s', (days, lastDay, mentor) => {
    const ar = ended();

    const extended = expectOk(
      ar.takePause({ days, seenUntil: until }, LEARNING, ORAL, at),
    );

    expect(extended).toMatchObject({ result: 'extended', lastDay, mentor });
    const reported = pull(ar).find(
      ([name]) => name === StudentEvents.pauseReported.name,
    );
    expect(reported?.[1] ?? {}).not.toHaveProperty('previousLastDay');
  });

  it('экран срока — тот же день задачи', () => {
    expect(ended().pauseMentor(at, LEARNING, ORAL)).toEqual({
      mentorFromLastDay: CASE_DAY,
    });
  });
});
