import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk, TEST_NOW } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { GetStudentWaitUc } from './get-student-wait.uc';
import {
  DAY,
  done,
  makeEnv,
  mentor,
  owner,
  REQ,
  STEP_1,
  STEP_2,
  STUDENT,
  streamOf,
  studentState,
} from './student-uc.fixture';

// Дни вести ждущему (SC-4): сколько своя запись ждёт по задаче — сам студент
// читает `StudentAr.waitDays` (ветки — тест домена); уже не ждёт —
// `NOT_WAITING`.

let env: ReturnType<typeof makeEnv>;

beforeEach(() => {
  env = makeEnv(TEST_NOW);
  env.seedStreams(streamOf('active'));
});

const read = (
  what: 'enrollment' | 'return' | 'outcome',
  caller: Caller<StreamUser> = owner,
) =>
  new GetStudentWaitUc(env.deps, StreamModuleDef).handle(
    { studentId: STUDENT, what },
    caller,
    REQ,
  );

describe('GetStudentWaitUc', () => {
  it('заявка ждёт 4 сут — сам студент видит 4', async () => {
    env.seedStudents(
      studentState('requested', { enrolledAt: TEST_NOW - 4 * DAY }),
    );

    expect(expectOk(await read('enrollment'))).toEqual({ days: 4 });
  });

  it('итог — по снимку потока, дни от конца программы', async () => {
    env.seedStudents(
      studentState('active', {
        enrolledAt: TEST_NOW - 10 * DAY,
        currentStepId: STEP_2,
        steps: [
          done(STEP_1, TEST_NOW - 9 * DAY, TEST_NOW - 8 * DAY),
          done(STEP_2, TEST_NOW - 8 * DAY, TEST_NOW - 3 * DAY),
        ],
      }),
    );

    expect(expectOk(await read('outcome'))).toEqual({ days: 3 });
  });

  it('уже не ждёт — NOT_WAITING', async () => {
    env.seedStudents(studentState('active', {}));

    expectErr(await read('enrollment'), 'STUDENT_NOT_WAITING');
  });

  it('чужая запись (ментор потока) — отказ прав', async () => {
    env.seedStudents(
      studentState('requested', { enrolledAt: TEST_NOW - 4 * DAY }),
    );

    expectErr(await read('enrollment', mentor), 'ACCESS_DENIED');
  });

  it('записи нет — NOT_FOUND', async () => {
    expectErr(await read('enrollment'), 'STUDENT_NOT_FOUND');
  });
});
