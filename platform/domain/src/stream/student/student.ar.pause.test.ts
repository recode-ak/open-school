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
  MENTOR,
  openSession,
  STEP_1,
  STREAM,
  STUDENT,
  stored,
  T0,
  USER,
} from './student.fixture';
import type { StudentState, StudyPause } from './student.state';
import type { InactivityFacts } from './student.types';
import type { PauseRefusal } from './study-pauses.types';

// Пауза в учёбе (работа «Пауза в учёбе», Ф1): «Взять паузу» — новая или
// продление идущей, отказы по порядку, тишина простоя на паузе, конец паузы
// действием студента, уходом и итогом. Дни — дни школы Asia/Oral (UTC+5):
// T0 — 1.06 15:00 школы.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };

/** Простой идёт: поток идёт, итога не ждёт; срок потока 30. */
const LEARNING: InactivityFacts = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
};

/** Начало дня школы через `days` дней после дня момента `from`. */
const dayAfter = (days: number, from = T0) => ORAL.startOfDayAfter(from, days);

const restore = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) =>
  StudentAr.restore(stored(status, { steps: [issued(STEP_1, T0)], ...extra }));

/** Цепочка простоя: отметки обоим, «Напомнить позже», предупреждения о записи. */
const chain: Partial<StudentState> = {
  notices: [
    { kind: 'inactivity_warn_student', sentAt: T0 - 5 * DAY },
    { kind: 'inactivity_warn_mentor', sentAt: T0 - 3 * DAY },
  ],
  mentorKeep: { at: T0 - 2 * DAY },
  lapseWarnings: { studentAt: T0 - 2 * DAY },
};

const pause = (extra: Partial<StudyPause> = {}): StudyPause => ({
  takenAt: T0,
  until: dayAfter(14),
  extensions: 0,
  ...extra,
});

describe('StudentAr.takePause — новая пауза', () => {
  it('«2w» у учащегося: пауза до начала дня школы через 14 дн., цепочка снята, pauseTaken', () => {
    const ar = restore('active', chain);

    const taken = expectOk(ar.takePause({ days: 14 }, LEARNING, ORAL, T0));

    const until = Date.UTC(2026, 5, 14, 19); // 15.06 00:00 школы
    expect(taken).toEqual({
      result: 'taken',
      until,
      lastDay: '2026-06-14',
      mentor: 'first',
    });
    expect(ar.snapshot().pauses).toEqual([
      { takenAt: T0, until, extensions: 0, mentorToldUntil: until },
    ]);
    expect(ar.snapshot().notices).toEqual([]);
    expect(ar.snapshot().mentorKeep).toBeUndefined();
    expect(ar.snapshot().lapseWarnings).toBeUndefined();
    expect(ar.pullEvents()).toEqual([
      StudentEvents.pauseTaken.make({
        ...ids,
        until,
        lastDay: '2026-06-14',
        number: 1,
      }),
      StudentEvents.pauseReported.make({
        ...ids,
        lastDay: '2026-06-14',
        told: 'first',
        number: 1,
        extensions: 0,
      }),
    ]);
  });
});

describe('StudentAr.takePause — продление идущей', () => {
  it('видел нынешний конец: та же пауза, конец от прежнего, pauseExtended', () => {
    const ar = restore('active', { pauses: [pause()] });
    const at = T0 + 3 * DAY;

    const extended = expectOk(
      ar.takePause({ days: 7, seenUntil: dayAfter(14) }, LEARNING, ORAL, at),
    );

    const until = dayAfter(21);
    expect(extended).toEqual({
      result: 'extended',
      until,
      lastDay: '2026-06-21',
      mentor: 'first',
    });
    expect(ar.snapshot().pauses).toEqual([
      pause({ until, extensions: 1, mentorToldUntil: until }),
    ]);
    expect(ar.pullEvents()).toEqual([
      StudentEvents.pauseExtended.make({
        ...ids,
        until,
        lastDay: '2026-06-21',
        wasLastDay: '2026-06-14',
        number: 1,
        extensions: 1,
      }),
      StudentEvents.pauseReported.make({
        ...ids,
        lastDay: '2026-06-21',
        told: 'first',
        number: 1,
        extensions: 1,
      }),
    ]);
  });
});

type Refusal = [
  title: string,
  status: StudentState['status'],
  extra: Partial<StudentState>,
  facts: InactivityFacts,
  seenUntil: number | undefined,
  code: PauseRefusal['code'],
  payload: PauseRefusal['payload'],
];

describe('StudentAr.takePause — отказы по порядку, запись не меняется', () => {
  const stopped = { ...LEARNING, streamRunning: false };
  const awaits = { ...LEARNING, awaitsOutcome: true };
  const session = { studySessions: [openSession(T0 - 10 * 60_000)] };
  const going = { pauses: [pause({ takenAt: T0 - DAY })] };

  it.each<Refusal>([
    [
      'ушёл',
      'abandoned',
      {},
      LEARNING,
      undefined,
      'STUDENT_NOT_STUDYING',
      undefined,
    ],
    [
      'с итогом',
      'advanced',
      {},
      LEARNING,
      undefined,
      'STUDENT_NOT_STUDYING',
      undefined,
    ],
    [
      'учится в неидущем потоке',
      'active',
      {},
      stopped,
      undefined,
      'STUDENT_NOT_STUDYING',
      undefined,
    ],
    [
      'зачислен, поток не начался',
      'enrolled',
      {},
      stopped,
      undefined,
      'STUDENT_STREAM_NOT_STARTED',
      undefined,
    ],
    [
      'зачислен и ждёт итога',
      'enrolled',
      {},
      { ...awaits, streamRunning: false },
      undefined,
      'STUDENT_STREAM_NOT_STARTED',
      undefined,
    ],
    [
      'ждёт итога',
      'active',
      {},
      awaits,
      undefined,
      'STUDENT_AWAITS_OUTCOME',
      undefined,
    ],
    [
      'ждёт итога, идёт занятие',
      'active',
      session,
      awaits,
      undefined,
      'STUDENT_AWAITS_OUTCOME',
      undefined,
    ],
    [
      'идёт занятие',
      'active',
      session,
      LEARNING,
      undefined,
      'STUDENT_SESSION_RUNNING',
      undefined,
    ],
    [
      'пауза идёт, видел другой конец',
      'active',
      going,
      LEARNING,
      dayAfter(7),
      'STUDENT_PAUSE_CHANGED',
      { lastDay: '2026-06-14' },
    ],
    [
      'пауза идёт, паузы не видел',
      'active',
      going,
      LEARNING,
      undefined,
      'STUDENT_PAUSE_CHANGED',
      { lastDay: '2026-06-14' },
    ],
    [
      'видел паузу, а её нет',
      'active',
      {},
      LEARNING,
      dayAfter(7),
      'STUDENT_PAUSE_CHANGED',
      {},
    ],
  ])('%s → отказ', (_, status, extra, facts, seenUntil, code, payload) => {
    const ar = restore(status, extra);
    const request =
      seenUntil === undefined ? { days: 7 } : { days: 7, seenUntil };

    const error = expectErr(ar.takePause(request, facts, ORAL, T0), code);

    expect(error.payload).toEqual(payload);
    expect(ar.snapshot()).toEqual(
      stored(status, { steps: [issued(STEP_1, T0)], ...extra }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });

  it('пауза истекла сроком без `ended`, видел её конец — PAUSE_CHANGED без дня, запись та же', () => {
    // Обход паузу ещё не закрыл: истекла в полночь между чтением и нажатием
    const expired = { pauses: [pause({ takenAt: T0 - 14 * DAY, until: T0 })] };
    const ar = restore('active', expired);

    const error = expectErr(
      ar.takePause({ days: 7, seenUntil: T0 }, LEARNING, ORAL, T0 + DAY),
      'STUDENT_PAUSE_CHANGED',
    );

    expect(error.payload).toEqual({});
    expect(ar.snapshot()).toEqual(
      stored('active', { steps: [issued(STEP_1, T0)], ...expired }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.takePause — предел за поток', () => {
  /** Кончившаяся сроком пауза в `days` дней, взятая за 40 дней до T0. */
  const past = (days: number): StudyPause => {
    const takenAt = T0 - 40 * DAY;
    return { takenAt, until: dayAfter(days, takenAt), extensions: 0 };
  };

  it('срок 30, взято 25, «2w» — PAUSE_TOO_LONG с остатком 5; запись не меняется', () => {
    const ar = restore('active', { pauses: [past(25)] });

    const error = expectErr(
      ar.takePause({ days: 14 }, LEARNING, ORAL, T0),
      'STUDENT_PAUSE_TOO_LONG',
    );

    expect(error.payload).toEqual({ leftDays: 5 });
    expect(ar.snapshot().pauses).toEqual([past(25)]);
  });

  it('остатка нет — PAUSE_TOO_LONG с остатком 0', () => {
    const ar = restore('active', { pauses: [past(30)] });

    const error = expectErr(
      ar.takePause({ days: 1 }, LEARNING, ORAL, T0),
      'STUDENT_PAUSE_TOO_LONG',
    );

    expect(error.payload).toEqual({ leftDays: 0 });
  });

  it('продление считает идущую целиком: срок 20, идёт 14 дн. — можно ещё 6, не 7', () => {
    const facts = { ...LEARNING, idleTermDays: 20 };
    const seen = { seenUntil: dayAfter(14) };
    const at = T0 + DAY;

    const error = expectErr(
      restore('active', { pauses: [pause()] }).takePause(
        { days: 7, ...seen },
        facts,
        ORAL,
        at,
      ),
      'STUDENT_PAUSE_TOO_LONG',
    );
    expect(error.payload).toEqual({ leftDays: 6 });
    expectOk(
      restore('active', { pauses: [pause()] }).takePause(
        { days: 6, ...seen },
        facts,
        ORAL,
        at,
      ),
    );
  });

  it('конец не тот и остатка нет — сначала PAUSE_CHANGED', () => {
    const ar = restore('active', { pauses: [past(30)] });

    expectErr(
      ar.takePause({ days: 1, seenUntil: T0 }, LEARNING, ORAL, T0),
      'STUDENT_PAUSE_CHANGED',
    );
  });
});

describe('StudentAr — на паузе простой молчит', () => {
  /** 10-й день простоя: шаг выдан за 10 дней до T0, пауза взята вчера. */
  const quiet = (extra: Partial<StudentState> = {}) =>
    restore('active', { steps: [issued(STEP_1, T0 - 10 * DAY)], ...extra });
  const onPause = { pauses: [pause({ takenAt: T0 - DAY })] };

  it('10-й день, пауза идёт — отметок простоя обходу ставить нечего', () => {
    expect(quiet().needsInactivityNotice(T0, LEARNING)).toBe(true);

    expect(quiet(onPause).needsInactivityNotice(T0, LEARNING)).toBe(false);
  });

  it('31-й день при сроке 30, взял паузу — предупреждения о записи «перестал учиться» нет', () => {
    const ar = restore('active', { steps: [issued(STEP_1, T0 - 31 * DAY)] });
    expect(ar.needsInactivityNotice(T0, LEARNING)).toBe(true);

    expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));

    expect(ar.needsInactivityNotice(T0 + DAY, LEARNING)).toBe(false);
  });

  it('предупреждения о записи были, пауза идёт — ни шага цепочки, ни записи', () => {
    // Запись собрана руками: взятие паузы предупреждения снимает, но цепочка
    // срока не должна идти на паузе и при лежащих в записи предупреждениях
    const warned = (extra: Partial<StudentState> = {}) =>
      restore('active', {
        steps: [issued(STEP_1, T0 - 40 * DAY)],
        lapseWarnings: { studentAt: T0 - 5 * DAY, mentorAt: T0 - 3 * DAY },
        ...extra,
      });
    const studentOnly = { lapseWarnings: { studentAt: T0 - 3 * DAY } };
    expect(warned().lapseDue(T0, LEARNING)).toBe(true);
    expect(warned(studentOnly).needsInactivityNotice(T0, LEARNING)).toBe(true);

    expect(warned(onPause).lapseDue(T0, LEARNING)).toBe(false);
    expect(
      warned({ ...studentOnly, ...onPause }).needsInactivityNotice(
        T0,
        LEARNING,
      ),
    ).toBe(false);
  });

  it('охранный: на паузе задачи простоя не ждут (взятие сняло отметки)', () => {
    const ar = quiet(chain);
    expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));

    expect(ar.stalledCase(LEARNING)).toBe(false);
    expect(ar.idleCase(LEARNING)).toBe(false);
  });
});

describe('StudentAr — действие студента кончает идущую паузу', () => {
  const HOUR = 60 * 60 * 1000;
  const until = dayAfter(14);

  it('«Начать занятие» на паузе: пауза кончилась занятием, studyResumed, ответ — конец паузы', () => {
    const ar = restore('active', { pauses: [pause()] });
    const at = T0 + 2 * DAY;

    const started = expectOk(ar.startSession(at));

    expect(started.pauseEnded).toEqual({ until });
    expect(ar.snapshot().pauses).toEqual([
      pause({ ended: { at, by: 'study' } }),
    ]);
    expect(ar.pullEvents()).toEqual([StudentEvents.studyResumed.make(ids)]);
  });

  it('«Вернуть занятие» на паузе (занятие закрыто таймером до паузы) — так же', () => {
    const timedOut = closedSession(T0 - 3 * HOUR, T0 - 2 * HOUR, 'timeout');
    const taken = pause({ takenAt: T0 - HOUR / 2 });
    const ar = restore('active', {
      studySessions: [timedOut],
      pauses: [taken],
    });

    const returned = expectOk(ar.returnSession(T0));

    expect(returned.pauseEnded).toEqual({ until });
    expect(ar.snapshot().pauses).toEqual([
      { ...taken, ended: { at: T0, by: 'study' } },
    ]);
    expect(ar.pullEvents()).toEqual([StudentEvents.studyResumed.make(ids)]);
  });

  it('без паузы ответ без pauseEnded; кончившуюся сроком занятие не трогает', () => {
    const expired = pause({ takenAt: T0 - 20 * DAY, until: dayAfter(-6) });
    const ar = restore('active', { pauses: [expired] });

    expect(expectOk(ar.startSession(T0))).toEqual({
      startedAt: T0,
      reused: false,
    });
    expect(ar.snapshot().pauses).toEqual([expired]);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr — уход и итог кончают идущую паузу; состояние паузы при любом статусе', () => {
  const at = T0 + 3 * DAY;

  it('«Покинуть учёбу» на паузе: пауза кончилась уходом; состояние — из истории, взять нельзя', () => {
    const ar = restore('active', { pauses: [pause()] });

    expectOk(ar.drop(at));

    expect(ar.snapshot().pauses).toEqual([
      pause({ ended: { at, by: 'left' } }),
    ]);
    expect(ar.pauseState(at + DAY, LEARNING, ORAL)).toEqual({
      last: {
        lastDay: '2026-06-14',
        until: dayAfter(14),
        endedAt: at,
        endedBy: 'left',
      },
      count: 1,
      days: 3,
      termDays: 30,
      leftDays: 27,
      offer: 'none',
      noneReason: 'not_studying',
    });
  });

  it('итог модуля на паузе: пауза кончилась итогом', () => {
    const ar = restore('active', { pauses: [pause()] });

    expectOk(ar.complete('advanced', 'module', MENTOR, at));

    expect(ar.snapshot().pauses).toEqual([
      pause({ ended: { at, by: 'outcome' } }),
    ]);
    expect(ar.pauseState(at, LEARNING, ORAL)).toMatchObject({
      count: 1,
      offer: 'none',
      noneReason: 'not_studying',
    });
  });
});

describe('StudentAr.pauseState — «можно ли взять паузу» тем же правилом, что отказы', () => {
  const stopped = { ...LEARNING, streamRunning: false };
  const awaits = { ...LEARNING, awaitsOutcome: true };
  const session = { studySessions: [openSession(T0 - 10 * 60_000)] };
  const used = (days: number): StudyPause => {
    const takenAt = T0 - 40 * DAY;
    return { takenAt, until: dayAfter(days, takenAt), extensions: 0 };
  };

  it.each<
    [
      string,
      StudentState['status'],
      Partial<StudentState>,
      InactivityFacts,
      string,
    ]
  >([
    ['ушёл', 'abandoned', {}, LEARNING, 'not_studying'],
    ['учится в неидущем потоке', 'active', {}, stopped, 'not_studying'],
    ['зачислен', 'enrolled', {}, stopped, 'not_started'],
    ['ждёт итога, идёт занятие', 'active', session, awaits, 'awaits_outcome'],
    ['идёт занятие', 'active', session, LEARNING, 'session'],
    [
      'паузы не осталось',
      'active',
      { pauses: [used(30)] },
      LEARNING,
      'no_left',
    ],
  ])('%s — offer none, причина %s', (_, status, extra, facts, reason) => {
    expect(restore(status, extra).pauseState(T0, facts, ORAL)).toMatchObject({
      offer: 'none',
      noneReason: reason,
    });
  });

  it('пауз нет — new: остаток весь срок; пауза идёт — extend с идущей', () => {
    expect(restore('active').pauseState(T0, LEARNING, ORAL)).toEqual({
      count: 0,
      days: 0,
      termDays: 30,
      leftDays: 30,
      offer: 'new',
    });
    expect(
      restore('active', { pauses: [pause()] }).pauseState(T0, LEARNING, ORAL),
    ).toEqual({
      current: {
        lastDay: '2026-06-14',
        until: dayAfter(14),
        number: 1,
        extensions: 0,
      },
      count: 1,
      days: 14,
      termDays: 30,
      leftDays: 16,
      offer: 'extend',
    });
  });
});

describe('StudentAr — сброс цепочки простоя паузы не трогает', () => {
  it('охранный: взял паузу → занятие → молчит 6 дн. → обход → снова занятие: история пауз на месте', () => {
    const ar = restore('active');
    expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));
    const back = T0 + 2 * DAY;
    expectOk(ar.startSession(back));
    const sweep = back + 6 * DAY;
    expectOk(ar.noticeInactivity(sweep, LEARNING, ORAL));
    expect(ar.snapshot().notices).not.toEqual([]);

    expectOk(ar.startSession(sweep + DAY));

    expect(ar.snapshot().notices).toEqual([]);
    expect(ar.snapshot().pauses).toEqual([
      {
        takenAt: T0,
        until: dayAfter(7),
        extensions: 0,
        ended: { at: back, by: 'study' },
      },
    ]);
  });
});

describe('StudentAr — вид записи без пауз', () => {
  /** Ключи вида записи: state без закрытых полей и ответы вопросов. */
  const VIEW_KEYS = [
    'uuid',
    'streamId',
    'userId',
    'enrolledAt',
    'status',
    'currentStepId',
    'steps',
    'createdAt',
    'updatedAt',
    'version',
    'session',
    'outcome',
    'inProgress',
    'enrolled',
    'neverStarted',
    'passed',
  ].sort();

  it('запись с паузой: в view() и viewAt() ключа pauses нет, ключи — по списку', () => {
    const ar = restore('active', { pauses: [pause()] });

    for (const view of [ar.view(), ar.viewAt(T0)]) {
      expect('pauses' in view).toBe(false);
      expect(Object.keys(view).sort()).toEqual(VIEW_KEYS);
    }
  });
});

describe('StudentAr — выпуск не меняет записей без пауз', () => {
  it.each<[string, (ar: StudentAr) => unknown]>([
    ['начать занятие', (ar) => expectOk(ar.startSession(T0))],
    ['покинуть учёбу', (ar) => expectOk(ar.drop(T0))],
    [
      'итог модуля',
      (ar) => expectOk(ar.complete('advanced', 'module', MENTOR, T0)),
    ],
    [
      'обход простоя',
      (ar) => expectOk(ar.noticeInactivity(T0 + 5 * DAY, LEARNING, ORAL)),
    ],
  ])('охранный: %s — ключа pauses не появилось', (_, act) => {
    const ar = restore('active');

    act(ar);

    expect('pauses' in ar.snapshot()).toBe(false);
  });
});

describe('StudentAr.pauseEnds — последние дни готовых сроков тем же правилом, что takePause', () => {
  it('пауз нет, остаток 30: неделя, две недели, остаток — от сегодня; совпадают с ответом takePause', () => {
    const ends = restore('active').pauseEnds(T0, LEARNING, ORAL);

    expect(ends).toEqual({
      week: '2026-06-07',
      twoWeeks: '2026-06-14',
      left: '2026-06-30',
    });
    for (const [days, lastDay] of [
      [7, ends?.week],
      [14, ends?.twoWeeks],
      [30, ends?.left],
    ] as const) {
      const taken = expectOk(
        restore('active').takePause({ days }, LEARNING, ORAL, T0),
      );
      expect<string | undefined>(taken.lastDay).toBe(lastDay);
    }
  });

  it('на паузе — от её конца; остаток меньше двух недель — без «двух недель»', () => {
    const ar = restore('active', { pauses: [pause()] }); // по 14.06, остаток 16

    expect(
      ar.pauseEnds(T0 + DAY, { ...LEARNING, idleTermDays: 24 }, ORAL),
    ).toEqual({
      week: '2026-06-21',
      left: '2026-06-24',
    });
  });

  it('остаток меньше недели — только остаток; взять нельзя — сроков нет', () => {
    const facts = { ...LEARNING, idleTermDays: 19 };
    expect(
      restore('active', { pauses: [pause()] }).pauseEnds(T0, facts, ORAL),
    ).toEqual({ left: '2026-06-19' });
    expect(restore('abandoned').pauseEnds(T0, LEARNING, ORAL)).toBeUndefined();
  });
});

describe('StudentAr.pauseEnds — границы остатка (мутации)', () => {
  it.each([
    [7, { week: '2026-06-07', left: '2026-06-07' }],
    [14, { week: '2026-06-07', twoWeeks: '2026-06-14', left: '2026-06-14' }],
  ])('остаток ровно %p дн. — срок помещается', (termDays, ends) => {
    expect(
      restore('active').pauseEnds(
        T0,
        { ...LEARNING, idleTermDays: termDays },
        ORAL,
      ),
    ).toEqual(ends);
  });
});
