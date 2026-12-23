import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { GetStudentHistoryUc } from './get-student-history.uc';
import {
  closedSession,
  done,
  issued,
  MINUTE,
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
} from './student-uc.fixture';

// История шагов студента (`platform/domain/docs/stream.md` §8): вход
// `{ streamId, studentId }`, выход — массив по шагам по возрастанию выдачи,
// история публична. Расчёт — `StudentProgressDqs.buildStepHistory` (его тест
// — в домене), здесь — отбор записи, права и сборка ответа.

/** Идентификатор, которого нет ни среди потоков, ни среди записей. */
const UNKNOWN = '99999999-9999-4999-8999-999999999999';

let env: ReturnType<typeof makeEnv>;
const ask = (
  caller: Caller<StreamUser> = mentor,
  input: { streamId?: string; studentId?: string } = {},
) =>
  new GetStudentHistoryUc(env.deps, StreamModuleDef).handle(
    { streamId: STREAM, studentId: STUDENT, ...input },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
  env.seedStudents(
    studentState('active', {
      steps: [
        done(STEP_1, T0, T0 + 5 * MINUTE),
        issued(STEP_2, T0 + 60 * MINUTE),
      ],
      currentStepId: STEP_2,
      studySessions: [closedSession(T0 - MINUTE, T0 + 10 * MINUTE, 'self')],
    }),
  );
});

describe('GetStudentHistoryUc — отбор записи', () => {
  it('студента с таким идентификатором нет — STUDENT_NOT_FOUND', async () => {
    expectErr(
      await ask(moderator, { studentId: UNKNOWN }),
      'STUDENT_NOT_FOUND',
    );
  });

  it('потока нет — STREAM_NOT_FOUND { streamId }', async () => {
    const error = expectErr(
      await ask(owner, { streamId: UNKNOWN }),
      'STREAM_NOT_FOUND',
    );

    expect(error.payload).toEqual({ streamId: UNKNOWN });
  });

  it('запись другого потока — STUDENT_NOT_FOUND, а не её история', async () => {
    env.seedStudents(studentState('active', { streamId: OTHER_STREAM }));

    expectErr(await ask(moderator), 'STUDENT_NOT_FOUND');
  });
});

describe('GetStudentHistoryUc — ответ', () => {
  it('массив по шагам по возрастанию выдачи: даты, время на шаг, зачёт, позиция', async () => {
    expect(expectOk(await ask())).toEqual([
      {
        stepId: STEP_1,
        issuedAt: T0,
        completedAt: T0 + 5 * MINUTE,
        studyMs: 5 * MINUTE,
        credited: false,
        position: {
          projectIndex: 1,
          projectTitle: 'Введение',
          lessonIndex: 1,
          lessonTitle: 'Урок 1',
          stepIndex: 1,
          totalSteps: 2,
        },
      },
      {
        stepId: STEP_2,
        issuedAt: T0 + 60 * MINUTE,
        credited: false,
        position: {
          projectIndex: 1,
          projectTitle: 'Введение',
          lessonIndex: 1,
          lessonTitle: 'Урок 1',
          stepIndex: 2,
          totalSteps: 2,
        },
      },
    ]);
  });
});
