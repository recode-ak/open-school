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
import { OpenStudentIdleTaskEr } from './open-student-idle-task.er';

// П-2: обход сообщил ментору о простое → задача «не занимается» ментору потока
// через фасад задач, громко. Конверт — `StudentIdleTasks.idle`.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () => ok({}));
});

const er = () =>
  new OpenStudentIdleTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  );

const reported = (
  quiet = false,
): EnvelopeOf<typeof StudentEvents.inactivityReported> => ({
  ...StudentEvents.inactivityReported.make({
    studentId: STUDENT,
    userId: USER,
    streamId: STREAM,
    days: 7,
    quiet,
  }),
  eventId: crypto.randomUUID(),
  occurredAt: TEST_NOW,
  aggregateId: STUDENT,
  cause: { kind: 'job', job: 'inactivitySweep', runId: 'j-1' },
  correlationId: 'c-1',
});

describe('OpenStudentIdleTaskEr', () => {
  it('inactivityReported → openTasks ментору потока от имени системы, громко (без quiet)', async () => {
    expectOk(await er().handle(reported()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.studentIdle,
          key: STUDENT,
          refs: { studentId: STUDENT, userId: USER, streamId: STREAM },
          executorIds: [MENTOR_ID],
        },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
    expect(tasks.received[0]?.input).not.toHaveProperty('quiet');
  });

  it('quiet (тот же обход предупредил ментора о записи) — задача тихо', async () => {
    expectOk(await er().handle(reported(true)));

    expect(tasks.received[0]?.input).toMatchObject({ quiet: true });
  });

  it('потока нет — вызова нет, ответ ok и предупреждение в лог', async () => {
    env = makeEnv();

    expectOk(await er().handle(reported()));

    expect(tasks.received).toEqual([]);
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({ level: 'warn', source: 'openStudentIdleTask' }),
    );
  });

  it('отказ модуля задач → ошибка реакции', async () => {
    tasks.answer(OpenTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(reported()), 'SERVER_INTERNAL');
  });
});
