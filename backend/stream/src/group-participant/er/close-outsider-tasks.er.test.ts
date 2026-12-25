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
import { CloseOutsiderTasksEr } from './close-outsider-tasks.er';

// По участнику без основания решили → задача уходит у всех организаторов:
// `closeTasks` по участнику с исходом «решено» — и при исключении, и когда
// оставили.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseOutsiderTasksEr(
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

const excluded = (): EnvelopeOf<
  typeof GroupParticipantEvents.outsiderExcluded
> =>
  envelope(
    GroupParticipantEvents.outsiderExcluded.make({
      participantId: PARTICIPANT,
      userId: USER,
    }),
  );
const kept = (): EnvelopeOf<typeof GroupParticipantEvents.outsiderKept> =>
  envelope(
    GroupParticipantEvents.outsiderKept.make({ participantId: PARTICIPANT }),
  );

const CLOSE = {
  kind: STREAM_TASK_KINDS.groupOutsider,
  key: PARTICIPANT,
  outcome: 'done',
};

describe('CloseOutsiderTasksEr', () => {
  it.each([
    ['outsiderExcluded', excluded],
    ['outsiderKept', kept],
  ])('%s → closeTasks(done) по участнику', async (_, event) => {
    expectOk(await er().handle(event()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      ['closeTasks', CLOSE],
    ]);
  });

  it('отказ модуля задач → ошибка реакции и запись в лог', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(kept()), 'SERVER_INTERNAL');

    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'closeOutsiderTasks',
      }),
    );
  });
});
