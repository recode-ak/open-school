import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CloseTasksUcDef,
  OpenTasksUcDef,
  SyncTasksUcDef,
  TaskModuleDef,
} from '@o-scl/domain/task';
import { SystemCaller } from 'dmg-core';
import {
  expectErr,
  expectOk,
  TEST_NOW,
  TEST_TRACE,
  testUuid,
} from 'dmg-core/testing';
import {
  makeTaskEnv,
  OUTCOME,
  POLIS,
  REQUEST,
  type TaskEnv,
} from '../task.fixture';
import { createTaskModule } from '../task.module';

// МОСТ ДО ФАЗЫ 3: прежние команды видов «Потоков» пишут прямо в polis. Своей
// записи нет, polis молчит — отказ. Вместе с мостом уйдёт и этот файл.

const A = testUuid(1);
const B = testUuid(2);
const SINCE = TEST_NOW - 1000;
const SYSTEM = new SystemCaller({
  kind: 'job',
  module: TaskModuleDef.name,
  name: 'syncOrganizerTasks',
});

let env: TaskEnv;

beforeEach(() => {
  env = makeTaskEnv();
});

const send = (
  command: Parameters<ReturnType<typeof createTaskModule>['dispatch']>[0],
) => createTaskModule(env.deps).dispatch(command, SYSTEM, TEST_TRACE);

const open = (more: object = {}) =>
  send(
    OpenTasksUcDef.command({
      kind: REQUEST,
      key: 'p1',
      refs: { participantId: 'p1' },
      executorIds: [A],
      ...more,
    }),
  );

describe('openTasks', () => {
  it('дело в polis: текст по виду, полис — от сборки, ждёт с этого мига', async () => {
    expectOk(await open());

    expect(env.polis.written).toEqual([
      [
        'openAppTask',
        {
          kind: REQUEST,
          key: 'p1',
          text: 'Разобрать заявку в группу студентов',
          refs: { participantId: 'p1' },
          personIds: [A],
          polisId: POLIS,
          since: TEST_NOW,
        },
      ],
    ]);
  });

  it('тихо и со сроком — так и в polis', async () => {
    expectOk(await open({ quiet: true, expiresAt: TEST_NOW + 1 }));

    expect(env.polis.written[0]?.[1]).toMatchObject({
      quiet: true,
      expiresAt: TEST_NOW + 1,
    });
  });

  it('ждать некого — polis не спрошен', async () => {
    expectOk(await open({ executorIds: [] }));

    expect(env.polis.written).toEqual([]);
  });
});

describe('closeTasks', () => {
  it('закрывает дело с исходом владельца', async () => {
    expectOk(
      await send(
        CloseTasksUcDef.command({ kind: REQUEST, key: 'p1', outcome: 'done' }),
      ),
    );

    expect(env.polis.written).toEqual([
      ['closeAppTask', { kind: REQUEST, key: 'p1', outcome: 'done' }],
    ]);
  });
});

describe('syncTasks', () => {
  it('недостающее открыто с мига владельца, лишнее закрыто, другой вид цел', async () => {
    env.polis.seed(
      { kind: REQUEST, key: 'gone', personIds: [A] },
      { kind: OUTCOME, key: 'gone', personIds: [A] },
    );

    const res = await send(
      SyncTasksUcDef.command({
        kind: REQUEST,
        items: [
          { key: 'p1', refs: {}, since: SINCE, executorIds: [A, B] },
          { key: 'nobody', refs: {}, executorIds: [] },
        ],
      }),
    );

    expect(expectOk(res)).toEqual({ opened: 1, closed: 1 });
    expect(
      env.polis.opened().map((t) => [t.kind, t.key, t.since, t.personIds]),
    ).toEqual([
      [OUTCOME, 'gone', 0, [A]],
      [REQUEST, 'p1', SINCE, [A, B]],
    ]);
  });

  it('срок вышел — сначала закрыто «истекло», а не «отменено»', async () => {
    env.polis.seed({
      kind: REQUEST,
      key: 'late',
      personIds: [A],
      expiresAt: TEST_NOW,
    });

    expectOk(await send(SyncTasksUcDef.command({ kind: REQUEST, items: [] })));

    expect(env.polis.tasks[0]?.closed).toEqual({ outcome: 'expired' });
  });
});

describe('мост — общее', () => {
  it('polis молчит — отказ', async () => {
    env.polis.silence();

    expectErr(await open(), 'SERVICE_UNAVAILABLE');
  });

  it('каждая команда берёт очередь tasks один раз', async () => {
    expectOk(await open());
    expectOk(
      await send(
        CloseTasksUcDef.command({ kind: REQUEST, key: 'p1', outcome: 'done' }),
      ),
    );
    expectOk(await send(SyncTasksUcDef.command({ kind: REQUEST, items: [] })));

    expect(env.taskTurns.taken).toEqual(['tasks', 'tasks', 'tasks']);
  });
});
