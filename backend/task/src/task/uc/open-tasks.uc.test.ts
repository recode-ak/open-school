import { beforeEach, describe, expect, it } from 'bun:test';
import { TaskModuleDef } from '@o-scl/domain/task';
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
import { OpenTasksUc } from './open-tasks.uc';

// Проводка: выборка открытых задач повода → `TaskOpeningDcs` → запись в UoW.
// Ветки открытия (новая, обновлённая, повтор исполнителя) держит DCS.

const KIND = 'stream.groupJoinRequest';
const KEY = 'participant-1';
const A = testUuid(1);
const B = testUuid(2);
const T0 = Date.UTC(2026, 11, 8, 9);

/** Вызов из реакции потоков — система, как у настоящего вызова через фасад. */
const SYSTEM = new SystemCaller({
  kind: 'eventReaction',
  module: 'stream',
  name: 'openJoinRequestTasks',
});

let tasks: TaskRepoFake;
let ctx: ReturnType<typeof testAppContext>;

beforeEach(() => {
  tasks = new TaskRepoFake();
  ctx = testAppContext();
});

const makeUc = () =>
  new OpenTasksUc(
    { app: ctx.app, facades: new ModuleFacades(), tasks, selfTouchedKinds: [] },
    TaskModuleDef,
  );

const REFS = { participantId: KEY, userId: 'user-1' };
const open = (executorIds: string[], quiet?: boolean) =>
  makeUc().handle(
    { kind: KIND, key: KEY, refs: REFS, executorIds, quiet },
    SYSTEM,
    TEST_TRACE,
  );
/** Опубликованные события: имя и payload. */
const published = () => ctx.published.map((e) => [e.name, e.payload]);

describe('OpenTasksUc', () => {
  it('новая задача и обновлённая записаны, выход {}', async () => {
    tasks.seed({
      uuid: testUuid(10),
      kind: KIND,
      key: KEY,
      refs: { participantId: KEY, userId: 'old' },
      executorId: A,
      status: 'open',
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
    const refs = { participantId: KEY, userId: 'new' };

    const res = await makeUc().handle(
      { kind: KIND, key: KEY, refs, executorIds: [A, B] },
      SYSTEM,
      TEST_TRACE,
    );

    expect(expectOk(res)).toEqual({});
    expect(
      tasks.saved.map((s) => [s.executorId, s.refs, s.createdAt]).sort(),
    ).toEqual(
      [
        [A, refs, T0],
        [B, refs, TEST_NOW],
      ].sort(),
    );
  });
});

describe('OpenTasksUc — срок задачи', () => {
  it('срок во входе — записан у новой задачи', async () => {
    const expiresAt = TEST_NOW + 7 * 24 * 60 * 60 * 1000;

    expectOk(
      await makeUc().handle(
        { kind: KIND, key: KEY, refs: REFS, executorIds: [A], expiresAt },
        SYSTEM,
        TEST_TRACE,
      ),
    );

    expect(tasks.saved.map((s) => s.expiresAt)).toEqual([expiresAt]);
  });
});

describe('OpenTasksUc — событие «задача открыта»', () => {
  it('по событию на новую задачу — имя и payload', async () => {
    expectOk(await open([A, B]));

    expect(published()).toEqual([
      ['task.task.opened', { kind: KIND, key: KEY, refs: REFS, executorId: A }],
      ['task.task.opened', { kind: KIND, key: KEY, refs: REFS, executorId: B }],
    ]);
  });

  it('повтор того же входа — новых событий нет', async () => {
    expectOk(await open([A]));
    const before = ctx.published.length;

    expectOk(await open([A]));

    expect(ctx.published).toHaveLength(before);
  });

  it('тихо (quiet) — задача записана, событий нет', async () => {
    expectOk(await open([A], true));

    expect(tasks.saved).toHaveLength(1);
    expect(ctx.published).toEqual([]);
  });

  it('прежняя задача повода закрыта — открытие снова даёт событие (новая задача)', async () => {
    tasks.seed({
      uuid: testUuid(10),
      kind: KIND,
      key: KEY,
      refs: REFS,
      executorId: A,
      status: 'closed',
      outcome: 'done',
      closedAt: T0,
      createdAt: T0,
      updatedAt: T0,
      version: 1,
    });

    expectOk(await open([A]));

    expect(published()).toEqual([
      ['task.task.opened', { kind: KIND, key: KEY, refs: REFS, executorId: A }],
    ]);
  });
});
