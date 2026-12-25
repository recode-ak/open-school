import { beforeEach, describe, expect, it } from 'bun:test';
import {
  GroupParticipantEvents,
  STREAM_TASK_KINDS,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import { makeEnv, PARTICIPANT, USER } from '../group-participant-uc.fixture';
import { CancelOutsiderTasksEr } from './cancel-outsider-tasks.er';

// Участник без основания вышел или зачислен на поток → задача уходит у всех
// организаторов: `closeTasks` по участнику (ключ из `userId`) с исходом «снято».

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CancelOutsiderTasksEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  );

function envelope<E extends { name: string; payload: unknown }>(event: E) {
  return {
    ...event,
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: PARTICIPANT,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  } as const;
}

const left = () =>
  envelope(
    GroupParticipantEvents.outsiderLeft.make({
      participantId: PARTICIPANT,
      userId: USER,
    }),
  );
const studentFacts = () => ({
  studentId: crypto.randomUUID(),
  userId: USER,
  streamId: crypto.randomUUID(),
  moduleId: crypto.randomUUID(),
});
const enrolled = () => envelope(StudentEvents.enrolled.make(studentFacts()));
const approvedRequest = () =>
  envelope(StudentEvents.requestApproved.make(studentFacts()));

const CLOSE = {
  kind: STREAM_TASK_KINDS.groupOutsider,
  key: PARTICIPANT,
  outcome: 'cancelled',
};

describe('CancelOutsiderTasksEr', () => {
  it.each([
    ['outsiderLeft', left],
    ['enrolled', enrolled],
    ['requestApproved', approvedRequest],
  ])('%s → closeTasks(cancelled) по участнику', async (_, event) => {
    expectOk(await er().handle(event()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      ['closeTasks', CLOSE],
    ]);
  });

  it('отказ модуля задач → ошибка реакции и запись в лог', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(left()), 'SERVER_INTERNAL');

    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'cancelOutsiderTasks',
      }),
    );
  });
});
