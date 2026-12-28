import { beforeEach, describe, expect, it } from 'bun:test';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { CoreErrors, type DomainError } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { EnrollmentAttemptId } from '../enrollment-attempt/enrollment-attempt-id';
import { CompleteStudentUc } from '../student/uc/complete-student.uc';
import { DropStudentUc } from '../student/uc/drop-student.uc';
import { EnrollStudentUc } from '../student/uc/enroll-student.uc';
import {
  MENTOR_ID,
  makeEnv,
  mentor,
  owner,
  REQ,
  STREAM,
  STUDENT,
  streamOf,
  T0,
  USER,
  withStep,
} from '../student/uc/student-uc.fixture';

// Порядок записи действия студента (D-OS-28): «начато» → polis → школьная
// половина; что остаётся после отказа и молчания. Смотрим через операции:
// уход — один шаг, исход — вход ментора и решающий шаг, зачисление — новая
// запись и попытка слова.

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const WORD = 'сова';

let env: ReturnType<typeof makeEnv>;
const own = { streamId: STREAM, studentId: STUDENT };
const drop = () =>
  new DropStudentUc(env.deps, StreamModuleDef).handle(own, owner, REQ);
const complete = () =>
  new CompleteStudentUc(env.deps, StreamModuleDef).handle(
    { ...own, outcome: 'advanced' },
    mentor,
    REQ,
  );
const enroll = () =>
  new EnrollStudentUc(env.deps, StreamModuleDef).handle(
    { streamId: STREAM, enrollmentKey: WORD },
    owner,
    REQ,
  );
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();

beforeEach(() => {
  env = makeEnv();
  env.polis.organizers = [MENTOR_ID];
  env.seedStreams(streamOf('active'));
  env.seedStudents(withStep());
});

describe('действие студента и polis', () => {
  it('к вызову polis «начато» уже записано, после — снято', async () => {
    let begun: unknown;
    env.polis.on('leaveParticipation', () => {
      begun = { ...stored().begun, status: stored().status };
    });

    expectOk(await drop());

    expect(begun).toMatchObject({ action: 'drop', at: T0, status: 'active' });
    expect(stored()).toMatchObject({ status: 'abandoned' });
    expect(stored().begun).toBeUndefined();
  });

  it('polis лежит до нажатия — «недоступно», ничего не начато', async () => {
    env.polis.refuse('getPolis', SILENT);

    expectErr(await drop(), 'SERVICE_UNAVAILABLE');
    expect(env.students.saved).toEqual([]);
    expect(env.polis.written()).toEqual([]);
  });

  it('потока в polis ещё нет — «недоступно», ничего не начато', async () => {
    const error = PolisErrors.NOT_FOUND.make({ polisId: STREAM });
    env.polis.refuse('getPolis', error);

    expectErr(await drop(), 'SERVICE_UNAVAILABLE');
    expect(env.students.saved).toEqual([]);
  });

  it('polis замолчал — «начато» ждёт разбора, запись видна прежней, события нет', async () => {
    env.polis.refuse('leaveParticipation', SILENT);

    expectErr(await drop(), 'STUDENT_POLIS_SILENT');
    expect(stored()).toMatchObject({
      status: 'active',
      begun: { action: 'drop', at: T0, calledAt: T0 },
    });
    expect(env.ctx.published).toEqual([]);
  });

  it.each(['enterPolis', 'setOutcome'])(
    'отказ на шаге %s — причина человеку, «начато» снято',
    async (step) => {
      env.polis.organizers = [];
      env.polis.refuse(step, PolisErrors.CLOSED.make());

      expectErr(await complete(), 'POLIS_CLOSED');
      expect(stored()).toMatchObject({ status: 'active' });
      expect(stored().begun).toBeUndefined();
      expect(env.ctx.published).toEqual([]);
    },
  );

  it('отказ, которого школа не ждёт, — сбой: в журнал, «начато» снято', async () => {
    const error = { code: 'POLIS_OWNER_APP_OTHER', kind: 'conflict' };
    env.polis.refuse('leaveParticipation', error as DomainError);

    expectErr(await drop(), 'SERVER_INTERNAL');
    expect(stored().begun).toBeUndefined();
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({ meta: expect.objectContaining({ error }) }),
    );
  });

  it('тот же исход уже стоит — polis не пишем', async () => {
    env.seedStudents(withStep({ status: 'advanced', completedAt: T0 }));

    expectOk(await complete());
    expect(env.polis.written()).toEqual([]);
  });
});

describe('зачисление и polis', () => {
  beforeEach(() => {
    env = makeEnv();
    env.seedStreams(streamOf('enrollment', { enrollmentKey: WORD }));
  });

  it('polis замолчал — записи не видно, она ждёт разбора', async () => {
    env.polis.refuse('joinPolis', SILENT);

    expectErr(await enroll(), 'STUDENT_POLIS_SILENT');
    expect(await env.students.findByStream(STREAM)).toEqual([]);
    expect(await env.students.findBegun()).toHaveLength(1);
  });

  it('polis отказал — записи нет, попытка слова потрачена', async () => {
    env.polis.refuse('joinPolis', PolisErrors.ENROLLMENT_CLOSED.make());

    expectErr(await enroll(), 'POLIS_ENROLLMENT_CLOSED');
    expect(await env.students.findBegun()).toEqual([]);
    expect(env.students.saved.at(-1)?.begun?.refused).toBe(true);
    expect(env.attempts.saved).toHaveLength(1);
  });

  it('polis лежит до нажатия — попытка слова не потрачена', async () => {
    env.polis.refuse('getPolis', SILENT);

    expectErr(await enroll(), 'SERVICE_UNAVAILABLE');
    expect(env.attempts.saved).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });

  it('попытка слова не записалась — «начато» нет: она пишется первой', async () => {
    env.attempts.failOn(
      EnrollmentAttemptId.of({ userId: USER, streamId: STREAM }),
    );

    expectErr(await enroll(), 'SERVER_INTERNAL');
    expect(env.students.saved).toEqual([]);
    expect(env.polis.written()).toEqual([]);
  });
});
