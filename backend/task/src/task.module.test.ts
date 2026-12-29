import { describe, expect, it } from 'bun:test';
import { RemindTasksJobDef } from '@o-scl/domain/task';
import { Trace } from 'dmg-core/app';
import { expectOk, testUuid, useTempDir } from 'dmg-core/testing';
import { TaskMarkJsonRepo } from './infra/task-mark.json-repo';
import { makeTaskEnv, REQUEST } from './task.fixture';
import { createTaskModule } from './task.module';

// Smoke модуля (D-127): собран на настоящем json-репозитории во временном
// каталоге, сводка пишет отметку на диск. Сценарии операций — в их тестах.

const ME = testUuid(50);
const NINE = Date.UTC(2026, 11, 19, 4);

const dir = useTempDir('task-module-');

describe('createTaskModule', () => {
  it('runJob: сводка — отметка напоминания на диске', async () => {
    const env = makeTaskEnv(NINE);
    env.polis.seed({ kind: REQUEST, key: 'p1', personIds: [ME] });
    const repo = () => new TaskMarkJsonRepo(dir().file('marks.json'));

    const report = await createTaskModule({
      ...env.deps,
      marks: repo(),
    }).runJob(RemindTasksJobDef, Trace.forJob(RemindTasksJobDef));

    expect(expectOk(report).failed).toBe(0);
    const [mark] = await repo().findByPerson(ME);
    expect(mark?.remindedAt()).toBe(NINE);
  });
});
