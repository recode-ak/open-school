import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { ReinstateStudentUc } from './reinstate-student.uc';
import {
  DAY,
  done,
  issued,
  makeEnv,
  mentor,
  moderator,
  OTHER_STREAM,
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

// Возврат выбывшего: только ментор потока
// (`canReinstate`, Policy раньше `fetch` и правил). Порядок правил: поток идёт
// (`streamRunning`); живая запись владельца в другом потоке возврату не
// мешает (несколько курсов одновременно), повтор даёт NOT_ABANDONED. Шаг возобновления выбирает DCS по
// снимку потока; Ar и события — `student.ar.test.ts`, DCS — своим тестом.

const NOW = T0 + 10 * DAY;
const OTHER_RECORD = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

let env: ReturnType<typeof makeEnv>;
const uc = () => new ReinstateStudentUc(env.deps, StreamModuleDef);
const reinstate = (
  caller: Caller<StreamUser> = mentor,
  input: { streamId?: string; studentId?: string } = {},
) =>
  uc().handle({ streamId: STREAM, studentId: STUDENT, ...input }, caller, REQ);
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const left = (extra = {}) =>
  studentState('abandoned', {
    abandonDetails: { who: 'mentor', cause: 'by_mentor' },
    currentStepId: STEP_2,
    steps: [done(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
    notices: [{ kind: 'inactivity_warn_student', sentAt: T0 + 6 * DAY }],
    ...extra,
  });

/** Ничего не записано и не опубликовано. */
const untouched = () => {
  expect(env.students.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

beforeEach(() => {
  env = makeEnv(NOW);
  env.seedStreams(streamOf('active'));
  env.seedStudents(left());
});

describe('ReinstateStudentUc — возврат', () => {
  it('ментор потока: abandoned → active, шаги и текущий шаг прежние, activeSince — «сейчас», notices пусты, abandonDetails нет', async () => {
    expect(expectOk(await reinstate())).toEqual({});

    expect(stored()).toMatchObject({
      status: 'active',
      currentStepId: STEP_2,
      steps: [done(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
      activeSince: NOW,
    });
    expect(stored().abandonDetails).toBeUndefined();
    expect(stored().notices).toEqual([]);
    // «Начато» и готовая запись
    expect(env.students.saved).toHaveLength(2);
  });

  it('событие reinstated { studentId, userId, streamId } — единственное', async () => {
    expectOk(await reinstate());

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.reinstated',
        { studentId: STUDENT, userId: USER, streamId: STREAM },
      ],
    ]);
  });

  it('допуск к модулю не перепроверяется: курс не спрашивается', async () => {
    expectOk(await reinstate());

    expect(env.course.received).toEqual([]);
  });
});

describe('ReinstateStudentUc — отказы', () => {
  it('модератор, не ментор потока — ACCESS_DENIED, ничего не записано', async () => {
    expectErr(await reinstate(moderator), 'ACCESS_DENIED');

    expect(stored().status).toBe('abandoned');
    untouched();
  });

  it('поток в наборе (enrollment) — STUDENT_RETURN_CLOSED, ничего не записано', async () => {
    env.seedStreams(streamOf('enrollment'));

    expectErr(await reinstate(), 'STUDENT_RETURN_CLOSED');

    expect(stored().status).toBe('abandoned');
    untouched();
  });

  it('живая запись владельца в другом потоке возврату не мешает: запись active, событие reinstated', async () => {
    env.seedStudents(
      left(),
      studentState('active', { uuid: OTHER_RECORD, streamId: OTHER_STREAM }),
    );

    expectOk(await reinstate());

    expect(stored().status).toBe('active');
    expect(env.ctx.published.map((e) => e.name)).toEqual([
      'stream.student.reinstated',
    ]);
  });

  it('повтор — STUDENT_NOT_ABANDONED, запись и события прежние', async () => {
    expectOk(await reinstate());
    const afterFirst = stored();
    const published = env.ctx.published.length;

    expectErr(await reinstate(), 'STUDENT_NOT_ABANDONED');

    expect(stored()).toEqual(afterFirst);
    expect(env.ctx.published).toHaveLength(published);
  });

  it('запись другого потока — STUDENT_NOT_FOUND', async () => {
    env.seedStudents(left({ streamId: OTHER_STREAM }));

    expectErr(await reinstate(), 'STUDENT_NOT_FOUND');
    untouched();
  });

  it('записи нет — STUDENT_NOT_FOUND; потока нет — STREAM_NOT_FOUND', async () => {
    expectErr(
      await reinstate(mentor, {
        studentId: '99999999-9999-4999-8999-999999999998',
      }),
      'STUDENT_NOT_FOUND',
    );
    expectErr(
      await reinstate(mentor, {
        streamId: '99999999-9999-4999-8999-999999999997',
      }),
      'STREAM_NOT_FOUND',
    );
  });
});
