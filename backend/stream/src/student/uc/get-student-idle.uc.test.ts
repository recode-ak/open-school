import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { GetStudentIdleUc } from './get-student-idle.uc';
import {
  closedSession,
  DAY,
  done,
  issued,
  makeEnv,
  mentor,
  moderator,
  OTHER_STREAM,
  owner,
  REQ,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  stranger,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';
import { TakePauseUc } from './take-pause.uc';

// Д-14: простой записи одним чтением — сам студент и ментор потока видят
// одно и то же; правило «ждёт ли задача» — `StudentAr` (Д-4), факты — как у
// обхода; прогресс и текущий шаг — по снимку потока фикстуры. Д-18 (Ф5):
// прогноз цепочки срока — `StudentAr.lapseOutlook` (Д-14), здесь — проводка.

const NOW = T0 + 9 * DAY;
const HOUR = 60 * 60 * 1000;
/**
 * Последняя активность — `T0 + DAY` (2.06 10:00 UTC); срок 30: простой дойдёт
 * до срока 2.07 10:00 UTC, предупреждение — ближайший обход 3.07 04:00 UTC
 * (09:00 школы того же дня школы).
 */
const WARN_AT = Date.UTC(2026, 6, 3, 4);
const RECORD_AT = WARN_AT + 4 * DAY;
const STUDENT_AT = T0 + 6 * DAY;
const MENTOR_AT = T0 + 8 * DAY;
const notices = [
  { kind: 'inactivity_warn_student' as const, sentAt: STUDENT_AT },
  { kind: 'inactivity_warn_mentor' as const, sentAt: MENTOR_AT },
];
const learner = (extra = {}) =>
  studentState('active', {
    currentStepId: STEP_2,
    steps: [done(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
    notices,
    ...extra,
  });

let env: ReturnType<typeof makeEnv>;
const read = (caller: Caller<StreamUser> = owner, streamId = STREAM) =>
  new GetStudentIdleUc(env.deps, StreamModuleDef).handle(
    { streamId, studentId: STUDENT },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv(NOW);
  env.seedStreams(streamOf('active'));
  env.seedStudents(learner());
});

describe('GetStudentIdleUc', () => {
  it('студент и ментор читают одно и то же: дни, обе задачи ждут, отметки, прогресс, текущий шаг', async () => {
    const expected = {
      studentId: STUDENT,
      userId: USER,
      streamId: STREAM,
      days: 8,
      stalled: true,
      idle: true,
      studentNoticedAt: STUDENT_AT,
      mentorNoticedAt: MENTOR_AT,
      progress: { completed: 1, total: 2 },
      next: {
        projectId: '11111111-1111-4111-8111-111111111111',
        lessonId: '22222222-2222-4222-8222-222222222222',
        stepId: STEP_2,
        lessonTitle: 'Урок 1',
        lessonIndex: 1,
      },
      lapse: {
        warnAt: WARN_AT,
        warned: false,
        mentorAt: WARN_AT + 2 * DAY,
        recordAt: RECORD_AT,
      },
      pause: {
        count: 0,
        days: 0,
        termDays: 30,
        leftDays: 30,
        offer: 'new' as const,
      },
      ends: { week: '2026-06-16', twoWeeks: '2026-06-23', left: '2026-07-09' },
      mentorFromLastDay: '2026-06-10', // ментору сообщено — любая пауза с сегодня
      // «Напомнить позже» возможно — сроки кнопок: 17 и 24 июня 00:00 школы
      keepEnds: {
        week: Date.UTC(2026, 5, 16, 19),
        twoWeeks: Date.UTC(2026, 5, 23, 19),
      },
    };

    expect(expectOk(await read(owner))).toEqual(expected);
    expect(expectOk(await read(mentor))).toEqual(expected);
  });

  it('решение «Напомнить позже» до срока — keep в ответе, задача ментора не ждёт, сроков keepEnds нет', async () => {
    const keep = { at: NOW - DAY, until: NOW + 6 * DAY };
    env.seedStudents(learner({ mentorKeep: keep }));

    const idle = expectOk(await read(mentor));

    expect(idle).toMatchObject({ stalled: true, idle: false, keep });
    expect(idle.keepEnds).toBeUndefined();
  });

  it('пауза идёт — сроков keepEnds нет («Напомнить позже» отказывает ON_PAUSE)', async () => {
    env.seedStudents(
      learner({
        pauses: [
          {
            takenAt: NOW - DAY,
            until: Date.UTC(2026, 5, 13, 19),
            extensions: 0,
          },
        ],
      }),
    );

    expect(expectOk(await read(mentor)).keepEnds).toBeUndefined();
  });

  it('ждёт итога — ни одна задача не ждёт, текущего шага нет', async () => {
    env.seedStudents(
      learner({ steps: [done(STEP_1), done(STEP_2)], currentStepId: STEP_2 }),
    );

    const idle = expectOk(await read());

    expect(idle).toMatchObject({
      stalled: false,
      idle: false,
      progress: { completed: 2, total: 2 },
    });
    expect(idle.next).toBeUndefined();
    expect(idle.lapse).toBeUndefined();
  });

  it('после предупреждения о записи — warned, дата предупреждения и когда ментору придёт сообщение о записи', async () => {
    const studentAt = T0 + 32 * DAY;
    env = makeEnv(T0 + 33 * DAY);
    env.seedStreams(streamOf('active'));
    env.seedStudents(learner({ lapseWarnings: { studentAt } }));

    // studentAt — 3.07 10:00 UTC; ментору — обход 6.07 04:00, запись — 8.07 04:00
    expect(expectOk(await read(mentor)).lapse).toEqual({
      warnAt: studentAt,
      warned: true,
      mentorAt: studentAt + 2 * DAY + 18 * HOUR,
      recordAt: studentAt + 4 * DAY + 18 * HOUR,
    });
  });

  it('записан до запуска и не начинал — сутки от запуска потока (launchedAt) вверх для текста (SC-8)', async () => {
    const launched = NOW - DAY - 14 * HOUR;
    env.seedStreams(streamOf('active', { launchedAt: launched }));
    env.seedStudents(
      studentState('active', {
        activeSince: launched,
        steps: [issued(STEP_1, launched)],
      }),
    );

    expect(expectOk(await read()).notStartedDays).toBe(2);
  });

  it('поток без момента запуска (запущен до выкатки) — notStartedDays нет', async () => {
    env.seedStudents(
      studentState('active', {
        activeSince: NOW - 2 * DAY,
        steps: [issued(STEP_1, NOW - 2 * DAY)],
      }),
    );

    expect(expectOk(await read())).not.toHaveProperty('notStartedDays');
  });

  it('поток в наборе — без lapse', async () => {
    env.seedStreams(streamOf('enrollment'));

    expect(expectOk(await read()).lapse).toBeUndefined();
  });

  it.each([
    ['посторонний', stranger],
    ['модератор', moderator],
  ])('%s — ACCESS_DENIED', async (_, caller) => {
    expectErr(await read(caller), 'ACCESS_DENIED');
  });

  it('запись другого потока — STUDENT_NOT_FOUND', async () => {
    expectErr(await read(owner, OTHER_STREAM), 'STUDENT_NOT_FOUND');
  });

  it('потока нет — STREAM_NOT_FOUND', async () => {
    env = makeEnv(NOW);
    env.seedStudents(learner());

    expectErr(await read(), 'STREAM_NOT_FOUND');
  });
});

// Пауза в учёбе: состояние паузы и последние дни готовых сроков — тем же
// правилом, что «Взять паузу» (`StudentAr.pauseEnds`); NOW — 10.06 школы,
// срок потока — 30.
describe('GetStudentIdleUc — пауза и сроки «📅»', () => {
  it('срок «неделя» — тот же последний день, что даст «Взять паузу»', async () => {
    const idle = expectOk(await read(owner));
    const taken = expectOk(
      await new TakePauseUc(env.deps, StreamModuleDef).handle(
        { streamId: STREAM, studentId: STUDENT, term: '1w' },
        owner,
        REQ,
      ),
    );

    expect(taken.lastDay).toBe(idle.ends?.week ?? '');
  });

  it('на паузе: сроки от её конца, остаток без её дней; ментор видит то же', async () => {
    const until = Date.UTC(2026, 5, 14, 19); // 15.06 00:00 школы
    env.seedStudents(
      learner({ pauses: [{ takenAt: NOW - DAY, until, extensions: 0 }] }),
    );

    const idle = expectOk(await read(mentor));

    expect(idle.pause).toMatchObject({
      current: { lastDay: '2026-06-14', until, number: 1, extensions: 0 },
      leftDays: 24,
      offer: 'extend',
    });
    expect(idle.ends).toEqual({
      week: '2026-06-21',
      twoWeeks: '2026-06-28',
      left: '2026-07-08',
    });
  });

  it('взять нельзя (ушёл) — состояние есть, сроков нет', async () => {
    env.seedStudents(learner({ status: 'abandoned' }));

    const idle = expectOk(await read(owner));

    expect(idle.pause).toMatchObject({
      offer: 'none',
      noneReason: 'not_studying',
    });
    expect(idle.ends).toBeUndefined();
  });
});

// Конец паузы: NOW — 10.06 15:00 школы, пауза взята 3.06 (после последней
// активности 2.06) и кончилась сроком 10.06 00:00 — день после паузы.
describe('GetStudentIdleUc — после паузы', () => {
  const until = Date.UTC(2026, 5, 9, 19); // 10.06 00:00 школы
  const pause = { takenAt: T0 + 2 * DAY, until, extensions: 0 };

  it('день после паузы, ментору не сообщено: когда узнает ментор и последний день паузы простоя', async () => {
    env.seedStudents(learner({ notices: [], pauses: [pause] }));

    const idle = expectOk(await read(mentor));

    // обход через 2 полных дня после конца — 12.06 04:00 UTC (09:00 школы)
    expect(idle.mentorLearnsAt).toBe(until + 2 * DAY + 9 * HOUR);
    expect(idle.pauseInIdleLastDay).toBe('2026-06-09');
    expect(idle).not.toHaveProperty('pauseInIdleUntil');
  });

  it('пауза кончилась занятием сегодня — продлить можно, «как было» — прежний последний день', async () => {
    const later = Date.UTC(2026, 5, 14, 19); // 15.06 00:00 школы
    const studied = NOW - 2 * HOUR;
    env.seedStudents(
      learner({
        notices: [],
        studySessions: [closedSession(studied, studied + HOUR, 'self')],
        pauses: [
          { ...pause, until: later, ended: { at: studied, by: 'study' } },
        ],
      }),
    );

    const idle = expectOk(await read(owner));

    expect(idle.pause).toMatchObject({
      offer: 'extend',
      last: { until: later, endedBy: 'study' },
    });
    expect(idle.ends?.asBefore).toBe('2026-06-14');
  });

  it('ушёл записью платформы после паузы — дни без паузы и её последний день есть (К4)', async () => {
    env.seedStudents(
      learner({
        status: 'abandoned',
        notices: [],
        pauses: [{ ...pause, ended: { at: until, by: 'term' } }],
      }),
    );

    const idle = expectOk(await read(owner));

    expect(idle.days).toBe(1);
    expect(idle.pauseInIdleLastDay).toBe('2026-06-09');
    expect(idle.mentorLearnsAt).toBeUndefined();
  });
});

describe('GetStudentIdleUc — пауза глазами ментора', () => {
  it('на паузе, о которой сообщено: с какого дня паузы сообщат и сообщённый день — днями школы', async () => {
    const until = Date.UTC(2026, 5, 14, 19); // 15.06 00:00 школы
    env.seedStudents(
      learner({
        notices: [],
        pauses: [
          { takenAt: NOW - DAY, until, extensions: 0, mentorToldUntil: until },
        ],
      }),
    );

    const idle = expectOk(await read(mentor));

    expect(idle).toMatchObject({
      mentorFromLastDay: '2026-06-10',
      mentorToldLastDay: '2026-06-14',
    });
  });
});
