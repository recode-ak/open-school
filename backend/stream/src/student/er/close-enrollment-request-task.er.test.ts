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
import {
  MODULE,
  makeEnv,
  STREAM,
  STUDENT,
  USER,
} from '../uc/student-uc.fixture';
import { CloseEnrollmentRequestTaskEr } from './close-enrollment-request-task.er';

// Заявка в идущий поток решена → задача уходит у ментора: `closeTasks` по
// записи-заявке с исходом «решено» — и при принятии, и при отказе.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseEnrollmentRequestTaskEr(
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

const approved = (): EnvelopeOf<typeof StudentEvents.requestApproved> =>
  envelope(
    StudentEvents.requestApproved.make({
      studentId: STUDENT,
      userId: USER,
      streamId: STREAM,
      moduleId: MODULE,
    }),
  );
const declined = (): EnvelopeOf<typeof StudentEvents.requestDeclined> =>
  envelope(
    StudentEvents.requestDeclined.make({
      studentId: STUDENT,
      userId: USER,
      streamId: STREAM,
      reason: 'Нет мест',
    }),
  );

describe('CloseEnrollmentRequestTaskEr', () => {
  it.each([
    { event: 'requestApproved', make: approved },
    { event: 'requestDeclined', make: declined },
  ])('$event → closeTasks(done) по записи-заявке', async ({ make }) => {
    expectOk(await er().handle(make()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'closeTasks',
        {
          kind: STREAM_TASK_KINDS.enrollmentRequest,
          key: STUDENT,
          outcome: 'done',
        },
      ],
    ]);
  });
});
