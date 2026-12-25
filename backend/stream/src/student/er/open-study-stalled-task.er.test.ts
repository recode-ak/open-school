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
import { makeEnv, STREAM, STUDENT, USER } from '../uc/student-uc.fixture';
import { OpenStudyStalledTaskEr } from './open-study-stalled-task.er';

// П-1: обход сообщил студенту о простое или конце паузы → задача «Учёба стоит»
// ему самому через фасад задач, громко; конец паузы в обход предупреждения о
// записи — тихо. Конверт — `StudentIdleTasks.stalled`.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () => ok({}));
});

const er = () =>
  new OpenStudyStalledTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  );

const warning = (): EnvelopeOf<typeof StudentEvents.inactivityWarning> => ({
  ...StudentEvents.inactivityWarning.make({
    studentId: STUDENT,
    userId: USER,
    streamId: STREAM,
    days: 5,
  }),
  eventId: crypto.randomUUID(),
  occurredAt: TEST_NOW,
  aggregateId: STUDENT,
  cause: { kind: 'job', job: 'inactivitySweep', runId: 'j-1' },
  correlationId: 'c-1',
});

describe('OpenStudyStalledTaskEr', () => {
  it('inactivityWarning → openTasks студенту от имени системы, громко (без quiet)', async () => {
    expectOk(await er().handle(warning()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.studyStalled,
          key: STUDENT,
          refs: { studentId: STUDENT, userId: USER, streamId: STREAM },
          executorIds: [USER],
        },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
    expect(tasks.received[0]?.input).not.toHaveProperty('quiet');
  });

  const ended = (
    quiet: boolean,
  ): EnvelopeOf<typeof StudentEvents.pauseEnded> => ({
    ...warning(),
    ...StudentEvents.pauseEnded.make({
      studentId: STUDENT,
      userId: USER,
      streamId: STREAM,
      lastDay: '2026-06-14',
      quiet,
    }),
  });

  it('pauseEnded → та же задача «Учёба стоит» студенту (задача конца паузы); громко', async () => {
    expectOk(await er().handle(ended(false)));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.studyStalled,
          key: STUDENT,
          refs: { studentId: STUDENT, userId: USER, streamId: STREAM },
          executorIds: [USER],
        },
      ],
    ]);
  });

  it('pauseEnded с quiet (тот же обход предупредил о записи) — задача тихо', async () => {
    expectOk(await er().handle(ended(true)));

    expect(tasks.received[0]?.input).toMatchObject({ quiet: true });
  });

  it('отказ модуля задач → ошибка реакции', async () => {
    tasks.answer(OpenTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(warning()), 'SERVER_INTERNAL');
  });
});
