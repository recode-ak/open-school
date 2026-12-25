import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { OpenTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { type EnvelopeOf, ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import {
  MENTOR_ID,
  makeEnv,
  STREAM,
  STUDENT,
  streamOf,
  USER,
} from '../uc/student-uc.fixture';
import { OpenEnrollmentRequestTaskEr } from './open-enrollment-request-task.er';

// Заявка в идущий поток ждёт решения → задача ментору потока через фасад задач
// (`StubFacade` по Def, ARC-06), громко. Конверт задачи — `EnrollmentRequestTask`.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () => ok({}));
});

const er = () =>
  new OpenEnrollmentRequestTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  );

function requested(): EnvelopeOf<typeof StudentEvents.requested> {
  return {
    ...StudentEvents.requested.make({
      studentId: STUDENT,
      userId: USER,
      streamId: STREAM,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STUDENT,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  };
}

describe('OpenEnrollmentRequestTaskEr', () => {
  it('requested → openTasks ментору потока от имени системы, громко (без quiet)', async () => {
    expectOk(await er().handle(requested()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.enrollmentRequest,
          key: STUDENT,
          refs: { studentId: STUDENT, userId: USER, streamId: STREAM },
          executorIds: [MENTOR_ID],
        },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
    expect(tasks.received[0]?.input).not.toHaveProperty('quiet');
  });

  it('потока нет — вызова нет, ответ ok и предупреждение в лог', async () => {
    env = makeEnv();

    expectOk(await er().handle(requested()));

    expect(tasks.received).toEqual([]);
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        source: 'openEnrollmentRequestTask',
      }),
    );
  });

  it('отказ модуля задач → ошибка реакции и запись в лог', async () => {
    tasks.answer(OpenTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(requested()), 'SERVER_INTERNAL');

    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'openEnrollmentRequestTask',
      }),
    );
  });
});
