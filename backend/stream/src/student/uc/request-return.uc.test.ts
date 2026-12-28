import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { RequestReturnUc } from './request-return.uc';
import {
  DAY,
  done,
  issued,
  makeEnv,
  mentor,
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

// Просьба ушедшего вернуться: только о своей записи (`isSelf` — Policy раньше
// правил), запись — своя самая новая в потоке (`OwnStudentDqs`), поток идёт
// (`streamRunningForReturn`). Переходы и события — `student.ar.return.test.ts`;
// здесь — проводка: загрузка, политика, правило, запись через UoW.

const NOW = T0 + 30 * DAY;
const LEFT_AT = T0 + 10 * DAY;
const NEWER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

let env: ReturnType<typeof makeEnv>;
const uc = () => new RequestReturnUc(env.deps, StreamModuleDef);
const request = (
  caller: Caller<StreamUser> = owner,
  input: { streamId?: string; studentId?: string } = {},
) =>
  uc().handle({ streamId: STREAM, studentId: STUDENT, ...input }, caller, REQ);
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const left = (extra = {}) =>
  studentState('abandoned', {
    abandonDetails: { who: 'platform', cause: 'inactivity' },
    currentStepId: STEP_2,
    steps: [done(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
    updatedAt: LEFT_AT,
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

describe('RequestReturnUc — просьба', () => {
  it('сам ушедший, поток идёт: просьба записана, статус «ушёл», событие returnRequested', async () => {
    expect(expectOk(await request())).toEqual({});

    expect(stored()).toMatchObject({
      status: 'abandoned',
      returnRequest: { at: NOW, leftAt: LEFT_AT },
    });
    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.returnRequested',
        { studentId: STUDENT, userId: USER, streamId: STREAM },
      ],
    ]);
  });
});

describe('RequestReturnUc — отказы', () => {
  it('чужая запись — ACCESS_DENIED (политика), ничего не записано', async () => {
    expectErr(await request(stranger), 'ACCESS_DENIED');
    untouched();
  });

  it('ментор потока за студента — ACCESS_DENIED', async () => {
    expectErr(await request(mentor), 'ACCESS_DENIED');
    untouched();
  });

  it.each(['enrollment', 'completed', 'archived'] as const)(
    'поток %s — STUDENT_RETURN_REQUEST_CLOSED, ничего не записано',
    async (status) => {
      env.seedStreams(streamOf(status));

      expectErr(await request(), 'STUDENT_RETURN_REQUEST_CLOSED');
      untouched();
    },
  );

  it('поток завершили, пока читали записи, — STUDENT_RETURN_REQUEST_CLOSED', async () => {
    const read = env.students.findByUser;
    env.students.findByUser = async (userId) => {
      env.seedStreams(streamOf('completed', { version: 1 }));
      return read(userId);
    };

    expectErr(await request(), 'STUDENT_RETURN_REQUEST_CLOSED');
    untouched();
  });

  it('просьба уже ждёт — STUDENT_RETURN_PENDING', async () => {
    env.seedStudents(
      left({ returnRequest: { at: NOW - DAY, leftAt: LEFT_AT } }),
    );

    expectErr(await request(), 'STUDENT_RETURN_PENDING');
    untouched();
  });

  it('вернули, пока человек смотрел карточку, — STUDENT_STUDYING_THIS_STREAM', async () => {
    env.seedStudents(studentState('active'));

    expectErr(await request(), 'STUDENT_STUDYING_THIS_STREAM');
    untouched();
  });

  it('в потоке есть своя запись новее — просьба по старой: STUDENT_NOT_FOUND', async () => {
    env.seedStudents(
      left(),
      studentState('requested', { uuid: NEWER, enrolledAt: T0 + 20 * DAY }),
    );

    expectErr(await request(), 'STUDENT_NOT_FOUND');
    untouched();
  });

  it('запись другого потока или нет записи — STUDENT_NOT_FOUND; потока нет — STREAM_NOT_FOUND', async () => {
    expectErr(
      await request(owner, {
        studentId: '99999999-9999-4999-8999-999999999998',
      }),
      'STUDENT_NOT_FOUND',
    );
    expectErr(
      await request(owner, {
        streamId: '99999999-9999-4999-8999-999999999997',
      }),
      'STREAM_NOT_FOUND',
    );
    untouched();
  });
});
