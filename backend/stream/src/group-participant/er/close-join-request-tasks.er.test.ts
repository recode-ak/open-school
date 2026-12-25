import { beforeEach, describe, expect, it } from 'bun:test';
import {
  GroupParticipantEvents,
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { type EnvelopeOf, ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import { makeEnv, PARTICIPANT, USER } from '../group-participant-uc.fixture';
import { CloseJoinRequestTasksEr } from './close-join-request-tasks.er';

// Заявка решена → задача уходит у всех организаторов: `closeTasks` по
// участнику с исходом «решено» — и при одобрении, и при отказе.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseJoinRequestTasksEr(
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

const approved = (): EnvelopeOf<typeof GroupParticipantEvents.joinApproved> =>
  envelope(
    GroupParticipantEvents.joinApproved.make({
      participantId: PARTICIPANT,
      by: 'organizer',
    }),
  );
const declined = (): EnvelopeOf<typeof GroupParticipantEvents.joinDeclined> =>
  envelope(
    GroupParticipantEvents.joinDeclined.make({
      participantId: PARTICIPANT,
      userId: USER,
    }),
  );

const CLOSE = {
  kind: STREAM_TASK_KINDS.groupJoinRequest,
  key: PARTICIPANT,
  outcome: 'done',
};

describe('CloseJoinRequestTasksEr', () => {
  it.each([
    ['joinApproved', approved],
    ['joinDeclined', declined],
  ])('%s → closeTasks(done) по участнику', async (_, event) => {
    expectOk(await er().handle(event()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      ['closeTasks', CLOSE],
    ]);
  });

  it('отказ модуля задач → ошибка реакции и запись в лог', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(approved()), 'SERVER_INTERNAL');

    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'closeJoinRequestTasks',
      }),
    );
  });
});
