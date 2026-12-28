import { beforeEach, describe, expect, it } from 'bun:test';
import { TaskModuleDef } from '@o-scl/domain/task';
import { type Identified, UserCaller } from 'dmg-core';
import {
  expectErr,
  expectOk,
  TEST_NOW,
  TEST_TRACE,
  testUuid,
} from 'dmg-core/testing';
import { makeTaskEnv, REQUEST, type TaskEnv } from '../../task.fixture';
import { ListMyTasksUc } from './list-my-tasks.uc';

// Проводка: дела субъекта из polis → свои виды → `MyTasksDqs`. Порядок, край и
// пустой список держит DQS. polis молчит — отказ, а не «ничего не ждёт».

const ME = testUuid(50);
const OTHER = testUuid(51);
const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = Date.UTC(2026, 11, 9, 9);

let env: TaskEnv;

beforeEach(() => {
  env = makeTaskEnv();
  env.polis.seed(
    { kind: REQUEST, key: 'old', personIds: [ME], since: T0, refs: { a: 'b' } },
    { kind: REQUEST, key: 'new', personIds: [ME, OTHER], since: T1 },
    {
      kind: REQUEST,
      key: 'closed',
      personIds: [ME],
      closed: { outcome: 'done' },
    },
    { kind: REQUEST, key: 'theirs', personIds: [OTHER], since: T0 },
    { kind: 'study.lesson', key: 'урок', personIds: [ME], since: T0 },
    { kind: 'Незнакомое', key: 'x', personIds: [ME], since: T0 },
  );
});

const handle = (input: object) =>
  new ListMyTasksUc(env.deps, TaskModuleDef).handle(
    input,
    new UserCaller<Identified>({ uuid: ME }),
    TEST_TRACE,
  );
const list = async (input: {
  page?: number;
  task?: { kind: string; key: string };
}) => expectOk(await handle(input));

describe('ListMyTasksUc', () => {
  it('мои открытые дела школы; урок, чужой вид, закрытое и чужое не видны', async () => {
    expect(await list({ page: 0 })).toEqual({
      total: 2,
      page: 0,
      task: {
        taskId: testUuid(701),
        kind: REQUEST,
        key: 'old',
        refs: { a: 'b' },
        openedAt: T0,
      },
    });
  });

  it('задача найдена по виду и ключу — её страница при любом page', async () => {
    const res = await list({ page: 0, task: { kind: REQUEST, key: 'new' } });

    expect([res.page, res.task?.key]).toEqual([1, 'new']);
  });

  it.each(['closed', 'theirs', 'unknown'])(
    'своей открытой нет (%s) — страница page, без неё — нулевая',
    async (key) => {
      const task = { kind: REQUEST, key };

      expect((await list({ page: 1, task })).task?.key).toBe('new');
      expect((await list({ task })).task?.key).toBe('old');
    },
  );

  it('срок вышел, сверки ещё не было — дела нет и в числе его нет', async () => {
    env.polis.seed({
      kind: REQUEST,
      key: 'expired',
      personIds: [ME],
      expiresAt: TEST_NOW - 1,
    });

    expect((await list({})).total).toBe(2);
  });

  it('polis молчит — SERVICE_UNAVAILABLE', async () => {
    env.polis.silence();

    expectErr(await handle({}), 'SERVICE_UNAVAILABLE');
  });
});
