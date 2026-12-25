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
import type { StudentState, StudyPause } from './student.state';
import type { InactivityFacts } from './student.types';

// Пауза в учёбе, Ф2: конец паузы и счёт без пауз — время без занятий без
// дней паузы, обход закрывает истёкшую паузу и даёт задачу, ментору — через
// 2 полных дня после конца, прогноз на паузе, продление в день после паузы и
// после занятия. Дни — дни школы Asia/Oral (UTC+5): T0 — 1.06 15:00 школы,
// начало дня школы (и конец паузы сроком) — 19:00 UTC, обход простоя —
// 04:00 UTC (09:00 школы), через 9 ч после начала дня школы.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
const HOUR = 60 * 60 * 1000;
/** Обход после конца паузы сроком: 09:00 школы того же дня — через 9 ч. */
const SWEEP_AFTER_END = 9 * HOUR;

/** Простой идёт: поток идёт, итога не ждёт; срок потока 30. */
const LEARNING: InactivityFacts = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
};

/** Начало дня школы через `days` дней после дня момента `from`. */
const dayAfter = (days: number, from = T0) => ORAL.startOfDayAfter(from, days);

/**
 * Студент молчит с T0 (шаг выдан в T0) `silent` дней, затем пауза на
 * `pauseDays` дней школы; `extra` перекрывает поля записи.
 */
const silentThenPause = (
  silent: number,
  pauseDays: number,
  extra: Partial<StudentState> = {},
) => {
  const takenAt = T0 + silent * DAY;
  const pause: StudyPause = {
    takenAt,
    until: dayAfter(pauseDays, takenAt),
    extensions: 0,
  };
  return {
    pause,
    ar: StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0)],
        pauses: [pause],
        ...extra,
      }),
    ),
  };
};

describe('StudentAr — время без занятий без дней паузы', () => {
  it('молчал 20 дн., пауза 14 дн. кончилась сроком, после неё 5 дн. — 25 дней', () => {
    const { ar, pause } = silentThenPause(20, 14);

    expect(ar.inactiveDays(pause.until + 5 * DAY)).toBe(25);
  });

  it('пауза идёт — время без занятий стоит', () => {
    const { ar, pause } = silentThenPause(5, 14);

    expect(ar.idleMs(pause.takenAt + 3 * DAY)).toBe(5 * DAY);
  });
});

/** События записи: имя и payload. */
const pull = (ar: StudentAr) =>
  ar.pullEvents().map((e): [string, unknown] => [e.name, e.payload]);

/** Обход простоя в `at`: правило записи решает, есть ли что делать. */
const sweep = (ar: StudentAr, at: number, facts = LEARNING) => {
  if (ar.needsInactivityNotice(at, facts)) {
    expectOk(ar.noticeInactivity(at, facts, ORAL));
  }
  return pull(ar);
};

describe('StudentAr — обход закрывает истёкшую паузу', () => {
  it('обход в конец паузы: пауза кончилась сроком, отметка студенту, pauseEnded один раз — без inactivityWarning', () => {
    const { ar, pause } = silentThenPause(20, 14);
    const lastDay = ORAL.lastDayBefore(pause.until);

    expect(sweep(ar, pause.until)).toEqual([
      [StudentEvents.pauseEnded.name, { ...ids, lastDay, quiet: false }],
    ]);
    expect(ar.snapshot().pauses).toEqual([
      { ...pause, ended: { at: pause.until, by: 'term' } },
    ]);
    expect(ar.snapshot().notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: pause.until },
    ]);

    expect(ar.needsInactivityNotice(pause.until + DAY, LEARNING)).toBe(false);
  });

  it.each<[string, InactivityFacts]>([
    ['ждёт итога', { ...LEARNING, awaitsOutcome: true }],
    ['поток не идёт', { ...LEARNING, streamRunning: false }],
  ])(
    '%s — пауза закрыта тихо: ни событий, ни отметок; через 2 дня ментору — тоже ничего',
    (_, facts) => {
      const { ar, pause } = silentThenPause(20, 14);

      expect(sweep(ar, pause.until, facts)).toEqual([]);
      expect(ar.snapshot().pauses).toEqual([
        { ...pause, ended: { at: pause.until, by: 'term' } },
      ]);
      expect(ar.snapshot().notices ?? []).toEqual([]);
      expect(sweep(ar, pause.until + 2 * DAY, facts)).toEqual([]);
    },
  );

  it.each<[string, number]>([
    ['на следующий день', 10 * HOUR],
    ['ровно в её конец', 0],
  ])(
    'истекла незакрытой, занятие %s — обход закрывает тихо: пауза не в этом простое',
    (_, after) => {
      const { ar, pause } = silentThenPause(20, 14);
      expectOk(ar.startSession(pause.until + after));
      pull(ar);

      expect(sweep(ar, pause.until + DAY)).toEqual([]);
      expect(ar.snapshot().pauses).toEqual([
        { ...pause, ended: { at: pause.until, by: 'term' } },
      ]);
      expect(ar.snapshot().notices ?? []).toEqual([]);
    },
  );
});

describe('StudentAr.stalledSweep — пауза кончилась сроком', () => {
  it('Д-С5: кончилась сроком до обхода, обход её не закрыл — обход откроет задачу «Учёба стоит» (pauseEnded)', () => {
    const { ar, pause } = silentThenPause(20, 14);
    const at = pause.until - 7 * HOUR;

    expect(ar.stalledSweep(at, LEARNING)).toEqual({
      sweepAt: pause.until + SWEEP_AFTER_END,
      days: 20,
    });
  });
});

describe('StudentAr — ментору после паузы через 2 полных дня после её конца', () => {
  it('молчал до паузы 10 дн. — не в обход конца, а через 2 дня', () => {
    const { ar, pause } = silentThenPause(10, 7);
    sweep(ar, pause.until);

    expect(sweep(ar, pause.until + DAY)).toEqual([]);
    expect(sweep(ar, pause.until + 2 * DAY)).toEqual([
      [
        StudentEvents.inactivityReported.name,
        { ...ids, days: 12, quiet: false },
      ],
    ]);
  });

  it('молчал до паузы 1 дн. — не ждёт 7-го дня', () => {
    const { ar, pause } = silentThenPause(1, 7);
    sweep(ar, pause.until);

    expect(sweep(ar, pause.until + 2 * DAY)).toEqual([
      [
        StudentEvents.inactivityReported.name,
        { ...ids, days: 3, quiet: false },
      ],
    ]);
  });
});

describe('StudentAr — цепочка срока после паузы — по времени без паузы', () => {
  it('молчал 20 дн., пауза 14 дн., срок 30 — предупреждение о записи через 10 дн. после конца, не на 9-й', () => {
    const { ar, pause } = silentThenPause(20, 14);
    for (const days of [0, 2]) sweep(ar, pause.until + days * DAY);

    expect(sweep(ar, pause.until + 9 * DAY)).toEqual([]);
    expect(sweep(ar, pause.until + 10 * DAY)).toEqual([
      [StudentEvents.lapseWarning.name, { ...ids, days: 30 }],
    ]);
  });

  it('взял паузу после предупреждения: в обход конца — предупреждение и тихая задача конца паузы; через 2 дня ментору — оба тихо в задаче; запись — не раньше чем через 4 дня', () => {
    const ar = StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0 - 31 * DAY)],
        lapseWarnings: { studentAt: T0 - DAY },
      }),
    );
    const { until } = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));
    pull(ar);
    const lastDay = ORAL.lastDayBefore(until);

    expect(sweep(ar, until)).toEqual([
      [StudentEvents.pauseEnded.name, { ...ids, lastDay, quiet: true }],
      [StudentEvents.lapseWarning.name, { ...ids, days: 31 }],
    ]);
    expect(sweep(ar, until + DAY)).toEqual([]);
    expect(sweep(ar, until + 2 * DAY)).toEqual([
      [
        StudentEvents.inactivityReported.name,
        { ...ids, days: 33, quiet: true },
      ],
      [StudentEvents.lapseReported.name, { ...ids, days: 33 }],
    ]);
    expect(ar.lapseDue(until + 3 * DAY, LEARNING)).toBe(false);
    expect(ar.lapseDue(until + 4 * DAY, LEARNING)).toBe(true);
  });
});

describe('StudentAr.takePause — продление в день после паузы', () => {
  it.each<[string, boolean]>([
    ['обход закрыл паузу', true],
    ['обход ещё не закрыл', false],
  ])(
    '%s: видел её конец — та же пауза, конец от прежнего, конец снят, задача конца паузы закроется',
    (_, closed) => {
      const { ar, pause } = silentThenPause(2, 7);
      if (closed) sweep(ar, pause.until);
      const at = pause.until + 10 * HOUR;

      const extended = expectOk(
        ar.takePause({ days: 7, seenUntil: pause.until }, LEARNING, ORAL, at),
      );

      const until = dayAfter(7, pause.until);
      const lastDay = ORAL.lastDayBefore(until);
      expect(extended).toEqual({
        result: 'extended',
        until,
        lastDay,
        mentor: 'first',
      });
      expect(ar.snapshot().pauses).toEqual([
        {
          takenAt: pause.takenAt,
          until,
          extensions: 1,
          mentorToldUntil: until,
        },
      ]);
      expect(ar.snapshot().notices).toEqual([]);
      expect(pull(ar)).toEqual([
        [
          StudentEvents.pauseExtended.name,
          {
            ...ids,
            until,
            lastDay,
            wasLastDay: ORAL.lastDayBefore(pause.until),
            number: 1,
            extensions: 1,
          },
        ],
        [
          StudentEvents.pauseReported.name,
          { ...ids, lastDay, told: 'first', number: 1, extensions: 1 },
        ],
      ]);
    },
  );
});

describe('StudentAr.takePause — пауза кончилась сроком, в тот же день занятие, снова пауза', () => {
  it('та же пауза, конец от прежнего; простой — с повторного взятия: часы от занятия до него — простой', () => {
    const { pause } = silentThenPause(2, 7);
    const studied = pause.until + 2 * HOUR;
    const ar = StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0)],
        studySessions: [closedSession(studied, studied + HOUR, 'self')],
        pauses: [{ ...pause, ended: { at: pause.until, by: 'term' } }],
      }),
    );
    const at = studied + 4 * HOUR;

    const { until } = expectOk(
      ar.takePause({ days: 7, seenUntil: pause.until }, LEARNING, ORAL, at),
    );

    expect(until).toBe(dayAfter(7, pause.until));
    expect(ar.snapshot().pauses).toEqual([
      { ...pause, until, extensions: 1, resumedAt: at },
    ]);
    expect(ar.idleMs(until + DAY)).toBe(DAY + 4 * HOUR);
  });
});

describe('StudentAr.takePause — снова в день, когда паузу кончило занятие', () => {
  const studied = T0 + 3 * DAY;
  const taken: StudyPause = { takenAt: T0, until: dayAfter(14), extensions: 0 };
  const record = () =>
    StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0 - DAY)],
        studySessions: [closedSession(studied, studied + HOUR / 2, 'self')],
        pauses: [{ ...taken, ended: { at: studied, by: 'study' } }],
      }),
    );
  const at = studied + 2 * HOUR;

  it('срок — от сегодня, та же пауза: момент повторного взятия, число пауз прежнее', () => {
    const ar = record();

    const extended = expectOk(
      ar.takePause({ days: 7, seenUntil: taken.until }, LEARNING, ORAL, at),
    );

    const until = dayAfter(7, at);
    expect(extended).toMatchObject({ result: 'extended', until });
    expect(ar.snapshot().pauses).toEqual([
      { ...taken, until, extensions: 1, resumedAt: at },
    ]);
    expect(ar.pauseState(at, LEARNING, ORAL).count).toBe(1);
  });

  it('«как было» — прежний конец', () => {
    const ar = record();

    const extended = expectOk(
      ar.takePause(
        { asBefore: true, seenUntil: taken.until },
        LEARNING,
        ORAL,
        at,
      ),
    );

    expect(extended).toMatchObject({
      result: 'extended',
      until: taken.until,
    });
    expect(ar.snapshot().pauses).toEqual([
      { ...taken, extensions: 1, resumedAt: at, mentorToldUntil: taken.until },
    ]);
  });

  it('время без занятий — от занятия до повторного взятия, пауза — с него', () => {
    const ar = record();
    expectOk(
      ar.takePause({ days: 1, seenUntil: taken.until }, LEARNING, ORAL, at),
    );
    const until = dayAfter(1, at);

    expect(ar.idleMs(until + DAY)).toBe(DAY + 2 * HOUR);
  });
});

describe('StudentAr.takePause — продлить нечего: пауза изменилась', () => {
  const PAUSE_CHANGED = 'STUDENT_PAUSE_CHANGED';

  it('охранный: кончилась сроком вчера — видел её конец: отказ без дня; не видел — новая пауза, число 2', () => {
    const { ar, pause } = silentThenPause(2, 7);
    const at = pause.until + DAY + 10 * HOUR;

    const error = expectErr(
      ar.takePause({ days: 7, seenUntil: pause.until }, LEARNING, ORAL, at),
      PAUSE_CHANGED,
    );
    expect(error.payload).toEqual({});

    expect(
      expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, at)),
    ).toMatchObject({ result: 'taken' });
    expect(ar.pauseState(at, LEARNING, ORAL).count).toBe(2);
  });

  it('кончилась занятием вчера — видел её конец: отказ без дня', () => {
    const studied = T0 + 3 * DAY;
    const ar = StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0 - DAY)],
        studySessions: [closedSession(studied, studied + HOUR, 'self')],
        pauses: [
          {
            takenAt: T0,
            until: dayAfter(14),
            extensions: 0,
            ended: { at: studied, by: 'study' },
          },
        ],
      }),
    );

    const error = expectErr(
      ar.takePause(
        { days: 7, seenUntil: dayAfter(14) },
        LEARNING,
        ORAL,
        studied + DAY,
      ),
      PAUSE_CHANGED,
    );
    expect(error.payload).toEqual({});
  });

  it('продлить можно, а конца не видел — отказ с днём продлеваемой', () => {
    const { ar, pause } = silentThenPause(2, 7);

    const error = expectErr(
      ar.takePause({ days: 7 }, LEARNING, ORAL, pause.until + HOUR),
      PAUSE_CHANGED,
    );
    expect(error.payload).toEqual({
      lastDay: ORAL.lastDayBefore(pause.until),
    });
  });

  it.each<[string, Partial<StudentState>, number | undefined]>([
    [
      'пауза идёт',
      { pauses: [{ takenAt: T0, until: dayAfter(7), extensions: 0 }] },
      dayAfter(7),
    ],
    [
      'день после паузы',
      {
        pauses: [{ takenAt: T0 - 7 * DAY, until: dayAfter(0), extensions: 0 }],
      },
      dayAfter(0),
    ],
    ['пауз нет', {}, undefined],
  ])('«как было» — %s: отказ', (_, extra, seenUntil) => {
    const ar = StudentAr.restore(
      stored('active', { steps: [issued(STEP_1, T0 - 10 * DAY)], ...extra }),
    );
    const request =
      seenUntil === undefined
        ? { asBefore: true as const }
        : { asBefore: true as const, seenUntil };

    expectErr(ar.takePause(request, LEARNING, ORAL, T0), PAUSE_CHANGED);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.takePause — новая пауза закрывает истёкшую незакрытую', () => {
  it('прежняя истекла 3 дня назад и не закрыта — кончилась сроком в своём конце, новая — вторая', () => {
    const { ar, pause } = silentThenPause(2, 7);
    const at = pause.until + 3 * DAY;

    expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, at));

    expect(ar.snapshot().pauses).toEqual([
      { ...pause, ended: { at: pause.until, by: 'term' } },
      {
        takenAt: at,
        until: dayAfter(7, at),
        extensions: 0,
        mentorToldUntil: dayAfter(7, at),
      },
    ]);
  });
});

describe('StudentAr.pauseState, pauseEnds — продлить можно и после конца паузы сегодня', () => {
  it('день после паузы: extend, last с концом; сроки — тем же правилом, что takePause; назавтра — new', () => {
    const { ar, pause } = silentThenPause(2, 7);
    const at = pause.until + HOUR;

    expect(ar.pauseState(at, LEARNING, ORAL)).toMatchObject({
      offer: 'extend',
      last: { until: pause.until, endedBy: 'term' },
    });
    const ends = ar.pauseEnds(at, LEARNING, ORAL);
    expect(ends?.asBefore).toBeUndefined();
    const { lastDay } = expectOk(
      ar.takePause({ days: 7, seenUntil: pause.until }, LEARNING, ORAL, at),
    );
    expect(ends?.week).toBe(lastDay);

    const { ar: later } = silentThenPause(2, 7);
    expect(later.pauseState(at + DAY, LEARNING, ORAL).offer).toBe('new');
  });

  const studied = T0 + 3 * DAY;
  const afterStudy = (extra: Partial<StudentState> = {}) =>
    StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0 - DAY)],
        studySessions: [closedSession(studied, studied + HOUR, 'self')],
        pauses: [
          {
            takenAt: T0,
            until: dayAfter(14),
            extensions: 0,
            ended: { at: studied, by: 'study' },
          },
        ],
        ...extra,
      }),
    );

  it('кончилась занятием сегодня: extend; «как было» — прежний последний день, тот же, что даст takePause', () => {
    const ar = afterStudy();
    const at = studied + 2 * HOUR;

    expect(ar.pauseState(at, LEARNING, ORAL)).toMatchObject({
      offer: 'extend',
      last: { until: dayAfter(14), endedBy: 'study' },
    });
    const ends = ar.pauseEnds(at, LEARNING, ORAL);
    const asBefore = expectOk(
      ar.takePause(
        { asBefore: true, seenUntil: dayAfter(14) },
        LEARNING,
        ORAL,
        at,
      ),
    );
    expect(ends?.asBefore).toBe(asBefore.lastDay);
  });

  it.each<[string, number, boolean]>([
    ['ровно в остаток (срок 14, остаток 11) — есть', 14, true],
    ['больше остатка (срок 13, остаток 10) — нет', 13, false],
  ])(
    'кончилась занятием сегодня, дни до прежнего конца (11) %s',
    (_, termDays, present) => {
      const facts = { ...LEARNING, idleTermDays: termDays };

      const ends = afterStudy().pauseEnds(studied + 2 * HOUR, facts, ORAL);

      expect(ends?.asBefore !== undefined).toBe(present);
    },
  );
});

describe('StudentAr — паузы и хранение (data-keeper)', () => {
  it('охранный: ушёл на паузе, вернули в тот же день — новая пауза, конец прежней «уходом» на месте', () => {
    const ar = StudentAr.restore(
      stored('active', { steps: [issued(STEP_1, T0 - DAY)] }),
    );
    expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));
    expectOk(ar.drop(T0 + HOUR));
    expectOk(ar.reinstate(STEP_1, T0 + 2 * HOUR));
    const at = T0 + 3 * HOUR;

    expect(ar.pauseState(at, LEARNING, ORAL).offer).toBe('new');
    expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, at));

    expect(ar.snapshot().pauses).toEqual([
      {
        takenAt: T0,
        until: dayAfter(7),
        extensions: 0,
        ended: { at: T0 + HOUR, by: 'left' },
      },
      { takenAt: at, until: dayAfter(7, at), extensions: 0 },
    ]);
  });
});

describe('StudentAr.idleState на паузе — как если бы не вернулся к её концу (К6)', () => {
  /** Молчал 31 день при сроке 30, предупреждён вчера, взял паузу на неделю в T0. */
  const warnedThenPause = () => {
    const ar = StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0 - 31 * DAY)],
        lapseWarnings: { studentAt: T0 - DAY },
      }),
    );
    const taken = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));
    pull(ar);
    return { ar, taken };
  };

  it('простой уже дошёл до срока: предупреждение — в первый обход после конца, запись — через 4 дня; ментор узнает через 2 полных дня — и в тот же обход ему сообщение о записи', () => {
    const { ar, taken } = warnedThenPause();
    const sweepAfterEnd = taken.until + SWEEP_AFTER_END;

    expect(ar.idleState(T0 + DAY, LEARNING)).toMatchObject({
      lapse: {
        warnAt: sweepAfterEnd,
        warned: false,
        mentorAt: sweepAfterEnd + 2 * DAY,
        recordAt: sweepAfterEnd + 4 * DAY,
      },
      mentorLearnsAt: sweepAfterEnd + 2 * DAY,
    });
  });

  // П4 приёмки: в день, когда ментор узнает о простое после паузы, ему
  // придёт сообщение о записи, а не задача, — если сообщение о записи по
  // прогнозу падает на тот же обход (`lapse.mentorAt` = `mentorLearnsAt`).
  // Взятие паузы снимает цепочку, поэтому `warned` здесь всегда `false`.
  it('ментору сообщили о записи до паузы — сообщение о записи снова в день, когда ментор узнает', () => {
    const ar = StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0 - 33 * DAY)],
        lapseWarnings: { studentAt: T0 - 3 * DAY, mentorAt: T0 - DAY },
      }),
    );
    const taken = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));

    const state = ar.idleState(T0 + DAY, LEARNING);
    const learns = taken.until + SWEEP_AFTER_END + 2 * DAY;

    expect(state.lapse?.warned).toBe(false);
    expect(state.lapse?.mentorAt).toBe(learns);
    expect(state.mentorLearnsAt).toBe(learns);
  });

  it('срок вышел, обход ещё не предупредил (30 полных дней — после обхода в 04:00 UTC, до следующего) — сообщение о записи в день, когда ментор узнает', () => {
    const ar = StudentAr.restore(
      stored('active', { steps: [issued(STEP_1, T0 - 30 * DAY - HOUR)] }),
    );
    const taken = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));

    const state = ar.idleState(T0 + DAY, LEARNING);
    const learns = taken.until + SWEEP_AFTER_END + 2 * DAY;

    expect(state.lapse?.mentorAt).toBe(learns);
    expect(state.mentorLearnsAt).toBe(learns);
  });

  it('до срока день — в день, когда ментор узнает, сообщения о записи нет: оно днём позже', () => {
    const ar = StudentAr.restore(
      stored('active', { steps: [issued(STEP_1, T0 - 29 * DAY)] }),
    );
    const taken = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));

    const state = ar.idleState(T0 + DAY, LEARNING);
    const sweepAfterEnd = taken.until + SWEEP_AFTER_END;

    expect(state.lapse?.mentorAt).toBe(sweepAfterEnd + 3 * DAY);
    expect(state.mentorLearnsAt).toBe(sweepAfterEnd + 2 * DAY);
  });

  it('до срока далеко: предупреждение — когда время без паузы дойдёт до срока', () => {
    const { ar, pause } = silentThenPause(5, 7);

    expect(ar.idleState(pause.takenAt + DAY, LEARNING).lapse?.warnAt).toBe(
      pause.until + 25 * DAY + SWEEP_AFTER_END,
    );
  });

  it('день после паузы: ментор узнает через 2 дня после конца, пауза простоя — её конец; ментору сообщили — даты нет', () => {
    const { ar, pause } = silentThenPause(2, 7);
    const sweepAfterEnd = pause.until + SWEEP_AFTER_END;

    expect(ar.idleState(pause.until + HOUR, LEARNING)).toMatchObject({
      mentorLearnsAt: sweepAfterEnd + 2 * DAY,
      pauseInIdleUntil: pause.until,
    });
    sweep(ar, sweepAfterEnd);
    sweep(ar, sweepAfterEnd + 2 * DAY);
    expect(
      ar.idleState(sweepAfterEnd + 2 * DAY + HOUR, LEARNING).mentorLearnsAt,
    ).toBeUndefined();
  });

  it('без пауз — паузы простоя нет', () => {
    const ar = StudentAr.restore(
      stored('active', { steps: [issued(STEP_1, T0)] }),
    );
    const state = ar.idleState(T0 + 3 * DAY, LEARNING);

    expect(state.pauseInIdleUntil).toBeUndefined();
  });
});

describe('StudentAr.takePause — даты цепочки после паузы в ответе (К1)', () => {
  it('до паузы было предупреждение о записи — предупреждение в первый обход после конца, запись через 4 дня', () => {
    const ar = StudentAr.restore(
      stored('active', {
        steps: [issued(STEP_1, T0 - 31 * DAY)],
        lapseWarnings: { studentAt: T0 - DAY },
      }),
    );

    const taken = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));

    expect(taken.lapseAfter).toEqual({
      warnAt: taken.until + SWEEP_AFTER_END,
      recordAt: taken.until + SWEEP_AFTER_END + 4 * DAY,
    });
  });

  it('предупреждения не было — дат нет', () => {
    const ar = StudentAr.restore(
      stored('active', { steps: [issued(STEP_1, T0 - 10 * DAY)] }),
    );

    const taken = expectOk(ar.takePause({ days: 7 }, LEARNING, ORAL, T0));

    expect(taken).not.toHaveProperty('lapseAfter');
  });
});
