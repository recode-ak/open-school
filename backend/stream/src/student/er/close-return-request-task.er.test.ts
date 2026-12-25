import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { type EnvelopeOf, ModuleFacades } from 'dmg-core/app';
import { expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import { makeEnv, STREAM, STUDENT, USER } from '../uc/student-uc.fixture';
import { CloseReturnRequestTaskEr } from './close-return-request-task.er';

// Просьба вернуться решена → задача уходит у ментора: `closeTasks` по записи
// ушедшего с исходом «решено» — при принятии в задаче, возврате кнопкой
// карточки студента (просьба снята) и отказе.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseReturnRequestTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  );

function envelope<E extends { name: string; payload: unknown }>(event: E) {
  return {
    ...event,
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STUDENT,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  } as const;
}

const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
const reinstated = (): EnvelopeOf<typeof StudentEvents.reinstated> =>
  envelope(StudentEvents.reinstated.make({ ...ids, onRequest: true }));
const declined = (): EnvelopeOf<typeof StudentEvents.returnDeclined> =>
  envelope(StudentEvents.returnDeclined.make({ ...ids, reason: 'Нет' }));

describe('CloseReturnRequestTaskEr', () => {
  it.each([
    { event: 'reinstated', make: reinstated },
    { event: 'returnDeclined', make: declined },
  ])('$event → closeTasks(done) по записи ушедшего', async ({ make }) => {
    expectOk(await er().handle(make()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'closeTasks',
        {
          kind: STREAM_TASK_KINDS.returnRequest,
          key: STUDENT,
          outcome: 'done',
        },
      ],
    ]);
  });
});
