import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamEvents,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import { makeEnv, STREAM } from '../uc/stream-uc.fixture';
import { CloseStartDueTaskEr } from './close-start-due-task.er';

// Поток запущен (с карточки, из дела, администратором) — дело «пора
// запустить» этого потока закрывается как решённое.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const react = () =>
  new CloseStartDueTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  ).handle({
    ...StreamEvents.launched.make({ streamId: STREAM }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STREAM,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  });

describe('CloseStartDueTaskEr', () => {
  it('launched — closeTasks вида startDue по потоку с исходом done', async () => {
    expectOk(await react());

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'closeTasks',
        { kind: STREAM_TASK_KINDS.startDue, key: STREAM, outcome: 'done' },
      ],
    ]);
  });

  it('отказ модуля задач — ответ реакции', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await react(), CoreErrors.SERVER_INTERNAL.code);
  });
});
