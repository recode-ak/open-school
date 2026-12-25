import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamEvents,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import {
  CloseTasksUcDef,
  OpenTasksUcDef,
  TaskModuleDef,
} from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import {
  MENTOR_ID,
  makeEnv,
  START,
  STREAM,
  state,
} from '../uc/stream-uc.fixture';
import { SyncStartDueTaskEr } from './sync-start-due-task.er';

// Старт перенесён — задача «пора запустить» сверяется по новому старту
// (`StreamAr.isStartDue`): пора — `openTasks` тихо, не пора — `closeTasks`
// «отменено». Часы стенда — 01.06.2026 15:00 по школе.

const DAY = 24 * 60 * 60 * 1000;

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef)
    .answer(OpenTasksUcDef, () => ok({}))
    .answer(CloseTasksUcDef, () => ok({}));
});

const react = async () =>
  expectOk(
    await new SyncStartDueTaskEr(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle({
      ...StreamEvents.startRescheduled.make({ streamId: STREAM }),
      eventId: crypto.randomUUID(),
      occurredAt: TEST_NOW,
      aggregateId: STREAM,
      cause: { kind: 'request', requestId: 'r-1' },
      correlationId: 'c-1',
    }),
  );

const calls = () => tasks.received.map(({ def, input }) => [def.name, input]);

describe('SyncStartDueTaskEr', () => {
  it('по новому старту уже пора (сменили время в день старта) — openTasks тихо', async () => {
    env.streams.seed(state('enrollment', { startDate: START + 2 * 3_600_000 }));

    await react();

    expect(calls()).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.startDue,
          key: STREAM,
          refs: { streamId: STREAM },
          executorIds: [MENTOR_ID],
          quiet: true,
        },
      ],
    ]);
  });

  it('по новому старту ещё не пора (перенесли на завтра) — closeTasks «отменено»', async () => {
    env.streams.seed(state('enrollment', { startDate: START + DAY }));

    await react();

    expect(calls()).toEqual([
      [
        'closeTasks',
        { kind: STREAM_TASK_KINDS.startDue, key: STREAM, outcome: 'cancelled' },
      ],
    ]);
  });

  it('потока нет — модуль задач не зовётся', async () => {
    await react();

    expect(calls()).toEqual([]);
  });
});
