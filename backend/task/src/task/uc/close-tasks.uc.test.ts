import { beforeEach, describe, expect, it } from 'bun:test';
import { TaskModuleDef, type TaskState } from '@o-scl/domain/task';
import { SystemCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectOk,
  TEST_NOW,
  TEST_TRACE,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { TaskRepoFake } from '../task.repo.fake';
import { CloseTasksUc } from './close-tasks.uc';

const KIND = 'stream.groupJoinRequest';
const KEY = 'participant-1';
const T0 = Date.UTC(2026, 11, 8, 9);

const SYSTEM = new SystemCaller({
  kind: 'eventReaction',
  module: 'stream',
  name: 'closeJoinRequestTasks',
});

const row = (uuid: string, extra: Partial<TaskState> = {}): TaskState => ({
  uuid,
  kind: KIND,
  key: KEY,
  refs: { participantId: KEY },
  executorId: testUuid(50),
  status: 'open',
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

let tasks: TaskRepoFake;

beforeEach(() => {
  tasks = new TaskRepoFake();
});

const close = () =>
  new CloseTasksUc(
    {
      app: testAppContext().app,
      facades: new ModuleFacades(),
      tasks,
      selfTouchedKinds: [],
    },
    TaskModuleDef,
  ).handle({ kind: KIND, key: KEY, outcome: 'done' }, SYSTEM, TEST_TRACE);

describe('CloseTasksUc', () => {
  it('задачи повода закрыты у всех исполнителей; чужая задача не тронута', async () => {
    tasks.seed(
      row(testUuid(1)),
      row(testUuid(2), { executorId: testUuid(51) }),
      row(testUuid(3), { key: 'participant-2' }),
    );

    expect(expectOk(await close())).toEqual({});

    expect(
      tasks.saved.map((s) => [s.uuid, s.status, s.outcome, s.closedAt]),
    ).toEqual([
      [testUuid(1), 'closed', 'done', TEST_NOW],
      [testUuid(2), 'closed', 'done', TEST_NOW],
    ]);
  });

  it('открытых нет — ничего не записано', async () => {
    tasks.seed(
      row(testUuid(1), { status: 'closed', outcome: 'done', closedAt: T0 }),
    );

    expectOk(await close());

    expect(tasks.saved).toEqual([]);
  });
});
