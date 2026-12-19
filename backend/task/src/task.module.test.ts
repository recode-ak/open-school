import { describe, expect, it } from 'bun:test';
import {
  ListMyTasksUcDef,
  OpenTasksUcDef,
  RemindTasksJobDef,
} from '@o-scl/domain/task';
import { type Identified, SystemCaller, UserCaller } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import {
  expectOk,
  TEST_TRACE,
  testAppContext,
  useTempDir,
} from 'dmg-core/testing';
import { TaskJsonRepo } from './infra/task.json-repo';
import { createTaskModule } from './task.module';

// Smoke модуля (D-127): модуль собран на настоящем json-репозитории во
// временном каталоге и пишет на диск — команда `openTasks` через `dispatch`,
// затем `listMyTasks` исполнителя новым модулем на том же файле; один
// `runJob` сводки. ER у модуля нет. Сценарии UC и Job — в их тестах.

const EXECUTOR: Identified = { uuid: crypto.randomUUID() };
const T0 = Date.UTC(2026, 11, 8, 9);

const dir = useTempDir('task-module-');

const makeModule = (at = T0) =>
  createTaskModule({
    app: testAppContext({ at }).app,
    facades: new ModuleFacades(),
    tasks: new TaskJsonRepo(dir().file('tasks.json')),
    selfTouchedKinds: [],
  });

const SYSTEM = new SystemCaller({
  kind: 'eventReaction',
  module: 'stream',
  name: 'openJoinRequestTasks',
});

describe('createTaskModule', () => {
  it('dispatch: openTasks пишет задачу на диск, listMyTasks её отдаёт', async () => {
    const opened = await makeModule().dispatch(
      OpenTasksUcDef.command({
        kind: 'stream.groupJoinRequest',
        key: 'participant-1',
        refs: { participantId: 'participant-1' },
        executorIds: [EXECUTOR.uuid],
      }),
      SYSTEM,
      TEST_TRACE,
    );
    expectOk(opened);

    const mine = await makeModule().dispatch(
      ListMyTasksUcDef.command({}),
      new UserCaller(EXECUTOR),
      TEST_TRACE,
    );

    expect(expectOk(mine)).toMatchObject({
      total: 1,
      page: 0,
      task: {
        kind: 'stream.groupJoinRequest',
        key: 'participant-1',
        openedAt: T0,
      },
    });
  });
});

describe('createTaskModule — runJob', () => {
  it('сводка через 3 дня: отметка напоминания на диске', async () => {
    expectOk(
      await makeModule().dispatch(
        OpenTasksUcDef.command({
          kind: 'stream.groupJoinRequest',
          key: 'participant-1',
          refs: { participantId: 'participant-1' },
          executorIds: [EXECUTOR.uuid],
        }),
        SYSTEM,
        TEST_TRACE,
      ),
    );
    const at = T0 + 3 * 24 * 60 * 60 * 1000;

    const report = await makeModule(at).runJob(
      RemindTasksJobDef,
      Trace.forJob(RemindTasksJobDef),
    );

    expect(expectOk(report).failed).toBe(0);
    const [task] = await new TaskJsonRepo(
      dir().file('tasks.json'),
    ).findOpenByExecutor(EXECUTOR.uuid);
    expect(task?.snapshot().remindedAt).toBe(at);
  });
});
