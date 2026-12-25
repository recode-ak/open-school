import { describe, expect, it } from 'bun:test';
import { TaskModuleDef, type TaskState } from '@o-scl/domain/task';
import { type Identified, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectOk,
  TEST_NOW,
  TEST_TRACE,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { TaskRepoFake } from '../task.repo.fake';
import { ListMyTasksUc } from './list-my-tasks.uc';

// Проводка: исполнитель — субъект вызывающего, выборка его открытых задач →
// `MyTasksDqs`. Порядок, край и пустой список держит DQS.

const ME = testUuid(50);
const OTHER = testUuid(51);
const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = Date.UTC(2026, 11, 9, 9);
const KIND = 'stream.groupJoinRequest';

const row = (
  uuid: string,
  executorId: string,
  more: Partial<TaskState> = {},
): TaskState => ({
  uuid,
  kind: KIND,
  key: uuid,
  refs: { participantId: uuid },
  executorId,
  status: 'open',
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...more,
});

const listOf = (tasks: TaskRepoFake) =>
  new ListMyTasksUc(
    {
      app: testAppContext().app,
      facades: new ModuleFacades(),
      tasks,
      selfTouchedKinds: [],
    },
    TaskModuleDef,
  );

describe('ListMyTasksUc', () => {
  it('задачи субъекта — страница с задачей; чужие не видны (Р-5)', async () => {
    const tasks = new TaskRepoFake().seed(
      row(testUuid(1), ME),
      row(testUuid(2), OTHER),
    );
    const uc = listOf(tasks);

    const res = await uc.handle(
      { page: 0 },
      new UserCaller<Identified>({ uuid: ME }),
      TEST_TRACE,
    );

    expect(expectOk(res)).toEqual({
      total: 1,
      page: 0,
      task: {
        taskId: testUuid(1),
        kind: 'stream.groupJoinRequest',
        key: testUuid(1),
        refs: { participantId: testUuid(1) },
        openedAt: T0,
      },
    });
  });
});

describe('ListMyTasksUc — страница задачи по виду и ключу', () => {
  // Мои: давняя (1), поздняя (2), закрытая (3); чужая открытая (4).
  const tasks = () =>
    new TaskRepoFake().seed(
      row(testUuid(1), ME),
      row(testUuid(2), ME, { createdAt: T1 }),
      row(testUuid(3), ME, { status: 'closed', outcome: 'done' }),
      row(testUuid(4), OTHER),
    );
  const list = async (input: {
    page?: number;
    task?: { kind: string; key: string };
  }) =>
    expectOk(
      await listOf(tasks()).handle(
        input,
        new UserCaller<Identified>({ uuid: ME }),
        TEST_TRACE,
      ),
    );

  it('задача найдена — её страница при любом page', async () => {
    const res = await list({ page: 0, task: { kind: KIND, key: testUuid(2) } });

    expect(res).toMatchObject({ total: 2, page: 1 });
    expect(res.task?.taskId).toBe(testUuid(2));
  });

  it.each([
    { case: 'закрытое своё', key: testUuid(3) },
    { case: 'чужое', key: testUuid(4) },
    { case: 'неизвестное', key: testUuid(9) },
  ])('$case — страница page', async ({ key }) => {
    const res = await list({ page: 1, task: { kind: KIND, key } });

    expect(res).toMatchObject({ total: 2, page: 1 });
    expect(res.task?.taskId).toBe(testUuid(2));
  });

  it('не найдено и page нет — страница 0', async () => {
    const res = await list({ task: { kind: KIND, key: testUuid(4) } });

    expect(res.page).toBe(0);
    expect(res.task?.taskId).toBe(testUuid(1));
  });
});

describe('ListMyTasksUc — срок задачи', () => {
  it('срок задачи наступил час назад, сверки ещё не было — задачи нет и в числе задач его нет', async () => {
    const tasks = new TaskRepoFake().seed(
      row(testUuid(1), ME, { expiresAt: TEST_NOW - 60 * 60 * 1000 }),
      row(testUuid(2), ME, { createdAt: T1 }),
    );

    const res = expectOk(
      await listOf(tasks).handle(
        { page: 0 },
        new UserCaller<Identified>({ uuid: ME }),
        TEST_TRACE,
      ),
    );

    expect(res.total).toBe(1);
    expect(res.task?.taskId).toBe(testUuid(2));
  });

  it('«▶️ К задаче» на задачу, истёкшую к нажатию, — страница page без неё', async () => {
    const tasks = new TaskRepoFake().seed(
      row(testUuid(1), ME, { expiresAt: TEST_NOW - 60 * 60 * 1000 }),
      row(testUuid(2), ME, { createdAt: T1 }),
    );

    const res = expectOk(
      await listOf(tasks).handle(
        { page: 0, task: { kind: KIND, key: testUuid(1) } },
        new UserCaller<Identified>({ uuid: ME }),
        TEST_TRACE,
      ),
    );

    expect([res.total, res.page, res.task?.taskId]).toEqual([
      1,
      0,
      testUuid(2),
    ]);
  });
});
