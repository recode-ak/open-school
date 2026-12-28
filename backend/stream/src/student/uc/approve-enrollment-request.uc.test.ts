import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { ApproveEnrollmentRequestUc } from './approve-enrollment-request.uc';
import {
  DAY,
  issued,
  MODULE,
  makeEnv,
  mentor,
  moderator,
  OTHER_STREAM,
  REQ,
  STEP_1,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';

// Одобрение заявки в идущий поток. Заявка — запись
// `requested`; решает только ментор потока (`canDecideRequest`). Правила
// `streamOpen` и `streamHasSteps` — те же, что при записи; живая запись в
// другом потоке одобрению не мешает (несколько курсов одновременно); допуск
// к модулю при одобрении не перепроверяется. Первый шаг берётся из снимка
// потока в момент одобрения: синхронизация контента могла убрать шаг,
// записанный в заявку. Повторное «Принять» даёт REQUEST_NOT_PENDING.

const STALE_STEP = '99999999-9999-4999-8999-999999999999';
const OTHER_RECORD = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const APPROVED_AT = T0 + 10 * DAY;

let env: ReturnType<typeof makeEnv>;
const uc = () => new ApproveEnrollmentRequestUc(env.deps, StreamModuleDef);
const approve = (
  caller: Caller<StreamUser> = mentor,
  input: { streamId?: string; studentId?: string } = {},
) =>
  uc().handle({ streamId: STREAM, studentId: STUDENT, ...input }, caller, REQ);
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();

/** Ничего не записано и не опубликовано. */
const untouched = () => {
  expect(env.students.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

beforeEach(() => {
  env = makeEnv(APPROVED_AT);
  env.seedStreams(streamOf('active'));
  env.seedStudents(studentState('requested', { currentStepId: STALE_STEP }));
});

describe('ApproveEnrollmentRequestUc — одобрение', () => {
  it('ментор потока: заявка → active, первый шаг — текущий первый шаг снимка (не записанный в заявку), activeSince — «сейчас», enrolledAt — момент подачи', async () => {
    expect(expectOk(await approve())).toEqual({});

    expect(stored()).toMatchObject({
      status: 'active',
      currentStepId: STEP_1,
      steps: [issued(STEP_1, APPROVED_AT)],
      activeSince: APPROVED_AT,
      enrolledAt: T0,
    });
  });

  it('событие requestApproved { studentId, userId, streamId, moduleId } — единственное, enrolled нет', async () => {
    expectOk(await approve());

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.requestApproved',
        {
          studentId: STUDENT,
          userId: USER,
          streamId: STREAM,
          moduleId: MODULE,
        },
      ],
    ]);
  });

  it('допуск к модулю при одобрении не перепроверяется: курс не спрашивается', async () => {
    expectOk(await approve());

    expect(env.course.received).toEqual([]);
  });
});

describe('ApproveEnrollmentRequestUc — отказы', () => {
  it('модератор, не ментор потока — ACCESS_DENIED, ничего не записано', async () => {
    expectErr(await approve(moderator), 'ACCESS_DENIED');

    expect(stored().status).toBe('requested');
    untouched();
  });

  it('живая запись владельца в другом потоке одобрению не мешает: заявка active, событие requestApproved', async () => {
    env.seedStudents(
      studentState('requested', { currentStepId: STALE_STEP }),
      studentState('active', { uuid: OTHER_RECORD, streamId: OTHER_STREAM }),
    );

    expect(expectOk(await approve())).toEqual({});

    expect(stored().status).toBe('active');
    expect(env.ctx.published.map((e) => e.name)).toEqual([
      'stream.student.requestApproved',
    ]);
  });

  it('повторное «Принять» — STUDENT_REQUEST_NOT_PENDING, запись прежняя', async () => {
    expectOk(await approve());
    const afterFirst = stored();
    const published = env.ctx.published.length;

    expectErr(await approve(), 'STUDENT_REQUEST_NOT_PENDING');

    expect(stored()).toEqual(afterFirst);
    expect(env.ctx.published).toHaveLength(published);
  });

  it('снимок потока без шагов — STUDENT_NO_STEPS, заявка остаётся', async () => {
    env.seedStreams(streamOf('active', { contentSnapshot: [] }));

    expectErr(await approve(), 'STUDENT_NO_STEPS');

    expect(stored().status).toBe('requested');
    untouched();
  });

  it('пока читали полис, обновление убрало все шаги, — STUDENT_NO_STEPS, до polis не дошло', async () => {
    env.polis.on('getPolis', () => {
      env.seedStreams(streamOf('active', { contentSnapshot: [], version: 1 }));
    });

    expectErr(await approve(), 'STUDENT_NO_STEPS');

    expect(env.polis.written()).toEqual([]);
    untouched();
  });

  it('поток завершён — STUDENT_ENROLLMENT_CLOSED (гонка с completeStream), заявка остаётся, ничего не записано', async () => {
    env.seedStreams(streamOf('completed'));

    expectErr(await approve(), 'STUDENT_ENROLLMENT_CLOSED');

    expect(stored().status).toBe('requested');
    untouched();
  });

  it('запись другого потока — STUDENT_NOT_FOUND', async () => {
    env.seedStudents(studentState('requested', { streamId: OTHER_STREAM }));

    expectErr(await approve(), 'STUDENT_NOT_FOUND');
  });

  it('записи нет — STUDENT_NOT_FOUND; потока нет — STREAM_NOT_FOUND', async () => {
    expectErr(
      await approve(mentor, {
        studentId: '99999999-9999-4999-8999-999999999998',
      }),
      'STUDENT_NOT_FOUND',
    );
    expectErr(
      await approve(mentor, {
        streamId: '99999999-9999-4999-8999-999999999997',
      }),
      'STREAM_NOT_FOUND',
    );
  });
});
