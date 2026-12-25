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
  DAY,
  done,
  MENTOR_ID,
  makeEnv,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  USER,
} from '../uc/student-uc.fixture';
import { OpenOutcomeDueTaskEr } from './open-outcome-due-task.er';

// Т3 Ф6 П-1: программа пройдена → задача «Пора поставить итог» ментору потока
// через фасад задач, громко. Конверт — `OutcomeDueTask`. п2 Ф2 (SC-10,
// К-12): ментор вернул прошедшего программу — та же задача сразу, тихо; не
// прошедшего — задачи нет.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () => ok({}));
});

const er = () =>
  new OpenOutcomeDueTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  );

const finished = (): EnvelopeOf<typeof StudentEvents.programFinished> => ({
  ...StudentEvents.programFinished.make({
    studentId: STUDENT,
    userId: USER,
    streamId: STREAM,
  }),
  eventId: crypto.randomUUID(),
  occurredAt: TEST_NOW,
  aggregateId: STUDENT,
  cause: { kind: 'request', requestId: 'r-1' },
  correlationId: 'c-1',
});

describe('OpenOutcomeDueTaskEr', () => {
  it('programFinished → openTasks ментору потока от имени системы, громко (без quiet)', async () => {
    expectOk(await er().handle(finished()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.outcomeDue,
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

    expectOk(await er().handle(finished()));

    expect(tasks.received).toEqual([]);
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({ level: 'warn', source: 'openOutcomeDueTask' }),
    );
  });

  it('отказ модуля задач → ошибка реакции', async () => {
    tasks.answer(OpenTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(finished()), 'SERVER_INTERNAL');
  });
});

const reinstated = (): EnvelopeOf<typeof StudentEvents.reinstated> => ({
  ...StudentEvents.reinstated.make({
    studentId: STUDENT,
    userId: USER,
    streamId: STREAM,
  }),
  eventId: crypto.randomUUID(),
  occurredAt: TEST_NOW,
  aggregateId: STUDENT,
  cause: { kind: 'request', requestId: 'r-2' },
  correlationId: 'c-2',
});

describe('OpenOutcomeDueTaskEr — ментор вернул студента', () => {
  it('прошёл программу и ждёт итога → openTasks ментору тихо (quiet)', async () => {
    env.seedStudents(
      studentState('active', {
        currentStepId: STEP_2,
        activeSince: TEST_NOW,
        steps: [
          done(STEP_1, TEST_NOW - 9 * DAY, TEST_NOW - 8 * DAY),
          done(STEP_2, TEST_NOW - 8 * DAY, TEST_NOW - 5 * DAY),
        ],
      }),
    );

    expectOk(await er().handle(reinstated()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.outcomeDue,
          key: STUDENT,
          refs: { studentId: STUDENT, userId: USER, streamId: STREAM },
          executorIds: [MENTOR_ID],
          quiet: true,
        },
      ],
    ]);
  });

  it('программа не пройдена → задачи нет', async () => {
    env.seedStudents(
      studentState('active', {
        currentStepId: STEP_2,
        activeSince: TEST_NOW,
        steps: [
          done(STEP_1, TEST_NOW - 9 * DAY, TEST_NOW - 8 * DAY),
          { stepId: STEP_2, status: 'issued', issuedAt: TEST_NOW - 8 * DAY },
        ],
      }),
    );

    expectOk(await er().handle(reinstated()));

    expect(tasks.received).toEqual([]);
  });

  it('записи нет → задачи нет, ok', async () => {
    expectOk(await er().handle(reinstated()));

    expect(tasks.received).toEqual([]);
  });
});
