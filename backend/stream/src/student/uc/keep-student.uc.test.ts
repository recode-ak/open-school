import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { GetStudentIdleUc } from './get-student-idle.uc';
import { KeepStudentUc } from './keep-student.uc';
import {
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
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';

// Д-13: «Напомнить позже» — только ментор потока записи (`canKeep`); срок
// `remindIn` → начало дня школы через N дней (зона фикстуры Asia/Oral,
// UTC+5); факты — как у обхода. Правило срока, порядок отказов и сроки
// чтения — `StudentAr.keep`, `keepEnds` (`student.ar.test.ts`, Д-5, Д-6,
// Д-16); здесь — проводка, коды и одно правило с `getStudentIdle.keepEnds`.

const NOW = T0 + 8 * DAY; // 2026-06-09 10:00 UTC = 15:00 школы
const notices = [
  { kind: 'inactivity_warn_student' as const, sentAt: T0 + 5 * DAY },
  { kind: 'inactivity_warn_mentor' as const, sentAt: T0 + 7 * DAY },
];
const idle = (extra = {}) =>
  studentState('active', { steps: [issued(STEP_1)], notices, ...extra });

let env: ReturnType<typeof makeEnv>;
const keep = (
  input: { remindIn?: string; streamId?: string } = {},
  caller: Caller<StreamUser> = mentor,
) =>
  new KeepStudentUc(env.deps, StreamModuleDef).handle(
    { streamId: STREAM, studentId: STUDENT, ...input },
    caller,
    REQ,
  );
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const untouched = () => {
  expect(env.students.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

beforeEach(() => {
  env = makeEnv(NOW);
  env.seedStreams(streamOf('active'));
  env.seedStudents(idle());
});

describe('KeepStudentUc — решение ментора', () => {
  it('«1w» — until = начало дня школы через 7 дней, запись и событие mentorKept', async () => {
    const UNTIL = Date.UTC(2026, 5, 15, 19); // 16.06 00:00 школы

    expect(expectOk(await keep({ remindIn: '1w' }))).toEqual({ until: UNTIL });

    expect(stored().mentorKeep).toEqual({ at: NOW, until: UNTIL });
    expect(stored().notices).toEqual(notices);
    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.mentorKept',
        { studentId: STUDENT, userId: USER, streamId: STREAM, until: UNTIL },
      ],
    ]);
  });

  it('без remindIn — без срока: ответ и событие без until', async () => {
    expect(expectOk(await keep())).toEqual({});

    expect(stored().mentorKeep).toEqual({ at: NOW });
    expect(env.ctx.published.map((e) => e.payload)).toEqual([
      { studentId: STUDENT, userId: USER, streamId: STREAM },
    ]);
  });
});

describe('KeepStudentUc — срок тем же правилом, что getStudentIdle.keepEnds (К3)', () => {
  it('«1w» и «2w» — until совпадает с keepEnds.week и twoWeeks в тот же момент', async () => {
    const read = () =>
      new GetStudentIdleUc(env.deps, StreamModuleDef).handle(
        { streamId: STREAM, studentId: STUDENT },
        mentor,
        REQ,
      );
    const ends = expectOk(await read()).keepEnds;

    expect(expectOk(await keep({ remindIn: '1w' })).until).toBe(ends?.week);
    env.seedStudents(idle());
    expect(expectOk(await keep({ remindIn: '2w' })).until).toBe(ends?.twoWeeks);
  });
});

describe('KeepStudentUc — отказы', () => {
  it('запись другого потока — STUDENT_NOT_FOUND', async () => {
    env.seedStudents(idle({ streamId: OTHER_STREAM }));

    expectErr(await keep(), 'STUDENT_NOT_FOUND');
    untouched();
  });

  it('потока нет — STREAM_NOT_FOUND', async () => {
    env = makeEnv(NOW);
    env.seedStudents(idle());

    expectErr(await keep(), 'STREAM_NOT_FOUND');
    untouched();
  });

  it.each([
    ['сам студент', owner],
    ['модератор', moderator],
  ])('%s — ACCESS_DENIED, запись не тронута', async (_, caller) => {
    expectErr(await keep({}, caller), 'ACCESS_DENIED');
    untouched();
  });

  it('remindIn «9w» — отказ входа, запись не тронута', async () => {
    expectErr(await keep({ remindIn: '9w' }), 'INPUT_VALIDATION');
    untouched();
  });

  it.each([
    [
      'не учится',
      studentState('abandoned', { notices }),
      'STUDENT_NOT_STUDYING',
    ],
    [
      'ждёт итога',
      idle({ steps: [done(STEP_1), done(STEP_2)] }),
      'STUDENT_AWAITS_OUTCOME',
    ],
    [
      'ментору не сообщено',
      idle({ notices: notices.slice(0, 1) }),
      'STUDENT_IDLE_RESUMED',
    ],
    [
      'напоминание уже выбрано',
      idle({ mentorKeep: { at: NOW - DAY } }),
      'STUDENT_ALREADY_KEPT',
    ],
  ] as const)('%s — %s по коду, запись не тронута', async (_, state, code) => {
    env.seedStudents(state);

    expectErr(await keep({ remindIn: '2w' }), code);
    untouched();
  });

  it('поток не идёт — STUDENT_NOT_STUDYING', async () => {
    env = makeEnv(NOW);
    env.seedStreams(streamOf('completed'));
    env.seedStudents(idle());

    expectErr(await keep(), 'STUDENT_NOT_STUDYING');
    untouched();
  });
});

describe('KeepStudentUc — на паузе', () => {
  it('пауза идёт — STUDENT_ON_PAUSE с последним днём школы, запись не тронута', async () => {
    const until = Date.UTC(2026, 5, 13, 19); // 14.06 00:00 школы
    env.seedStudents(
      idle({
        notices: [],
        pauses: [{ takenAt: NOW - DAY, until, extensions: 0 }],
      }),
    );

    const refused = expectErr(await keep(), 'STUDENT_ON_PAUSE');

    expect(refused.payload).toEqual({ lastDay: '2026-06-13' });
    untouched();
  });
});
