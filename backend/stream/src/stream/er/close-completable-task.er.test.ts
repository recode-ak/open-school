import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamEvents,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectOk, StubFacade, TEST_NOW, testUuid } from 'dmg-core/testing';
import { makeEnv, STREAM } from '../uc/stream-uc.fixture';
import { CloseCompletableTaskEr } from './close-completable-task.er';

// Дело «поток можно завершить» уходит: поток завершён — «решено»; заявка в
// идущий поток или возврат студента — «отменено».

const ids = { studentId: testUuid(2), userId: testUuid(3), streamId: STREAM };

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const envelope = <E extends { name: string; payload: unknown }>(event: E) =>
  ({
    ...event,
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STREAM,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  }) as const;

const react = async (event: Parameters<CloseCompletableTaskEr['handle']>[0]) =>
  expectOk(
    await new CloseCompletableTaskEr(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle(event),
  );

const closed = () => tasks.received.map(({ input }) => input);

describe('CloseCompletableTaskEr', () => {
  it('поток завершён — closeTasks «решено»', async () => {
    await react(envelope(StreamEvents.completed.make({ streamId: STREAM })));

    expect(closed()).toEqual([
      { kind: STREAM_TASK_KINDS.completable, key: STREAM, outcome: 'done' },
    ]);
  });

  it.each([
    [
      'заявка в идущий поток',
      () => envelope(StudentEvents.requested.make(ids)),
    ],
    ['студента вернули', () => envelope(StudentEvents.reinstated.make(ids))],
  ])('%s — closeTasks «отменено»', async (_, event) => {
    await react(event());

    expect(closed()).toEqual([
      {
        kind: STREAM_TASK_KINDS.completable,
        key: STREAM,
        outcome: 'cancelled',
      },
    ]);
  });
});
