import { beforeEach, describe, expect, it } from 'bun:test';
import {
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireModuleDef,
  SyncQuestionnaireTasksJobDef,
} from '@o-scl/domain/questionnaire/contract';
import { SyncTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade } from 'dmg-core/testing';
import {
  COURSE,
  HOUR,
  likertState,
  makeEnv,
  OTHER_QUESTIONNAIRE,
  OTHER_USER,
  QUESTIONNAIRE,
  RESPONDENT,
  state,
  T0,
} from '../uc/questionnaire-uc.fixture';
import { SyncQuestionnaireTasksJob } from './sync-questionnaire-tasks.job';

// Задание собирает обычные анкеты в работе и зовёт `syncTasks` один раз для
// вида «Завершить анкету» от системы задания: у каждой задачи свой исполнитель —
// респондент. Ветки сверки — `TaskSyncDcs`; правило курса в `refs` — тесты
// реакции `openQuestionnaireTask` (общий конверт задачи).

const STARTED_EARLIER = T0 - 48 * HOUR;

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(SyncTasksUcDef, () =>
    ok({ opened: 0, closed: 0 }),
  );
});

const run = async () =>
  expectOk(
    await new SyncQuestionnaireTasksJob(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      QuestionnaireModuleDef,
    ).handle(Trace.forJob(SyncQuestionnaireTasksJobDef)),
  );

const inputs = () =>
  tasks.received.map(({ def, input }) => [def.name, input] as const);

describe('SyncQuestionnaireTasksJob', () => {
  it('две обычные анкеты в работе — один вызов syncTasks от системы, у каждой задачи свой респондент', async () => {
    env.seed(
      state('in_progress'),
      state('in_progress', {
        uuid: OTHER_QUESTIONNAIRE,
        respondentId: OTHER_USER,
        ownerInfo: {},
        createdAt: STARTED_EARLIER,
        updatedAt: T0,
      }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 1, failed: 0 });
    expect(inputs()).toEqual([
      [
        'syncTasks',
        {
          kind: QUESTIONNAIRE_TASK_KINDS.complete,
          items: [
            {
              key: QUESTIONNAIRE,
              refs: { questionnaireId: QUESTIONNAIRE, courseId: COURSE },
              executorIds: [RESPONDENT],
              since: T0,
            },
            {
              key: OTHER_QUESTIONNAIRE,
              refs: { questionnaireId: OTHER_QUESTIONNAIRE },
              executorIds: [OTHER_USER],
              since: STARTED_EARLIER,
            },
          ],
        },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
  });

  it('завершённая, прерванная и likert-анкета — не задачи', async () => {
    env.seed(
      state('completed', { completedAt: T0 }),
      state('abandoned', { uuid: OTHER_QUESTIONNAIRE }),
      likertState('in_progress', {
        uuid: '00000000-0000-4000-8000-000000000044',
      }),
    );

    await run();

    expect(inputs()).toEqual([
      ['syncTasks', { kind: QUESTIONNAIRE_TASK_KINDS.complete, items: [] }],
    ]);
  });

  it('анкет в работе нет — вызов с пустыми items: так закрываются задачи ушедших анкет', async () => {
    const report = await run();

    expect(report).toEqual({ processed: 1, failed: 0 });
    expect(inputs()).toEqual([
      ['syncTasks', { kind: QUESTIONNAIRE_TASK_KINDS.complete, items: [] }],
    ]);
  });

  it('отказ модуля задач — отчёт {processed: 0, failed: 1} и запись в лог', async () => {
    tasks.answer(SyncTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    const report = await run();

    expect(report).toEqual({ processed: 0, failed: 1 });
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'syncQuestionnaireTasks',
      }),
    );
  });

  it('сверка что-то изменила — строка info с числами и видом; без перемен лога нет', async () => {
    const infos = () =>
      env.ctx.logs.filter(
        (l) => l.level === 'info' && l.source === 'syncQuestionnaireTasks',
      );

    await run();
    expect(infos()).toEqual([]);

    tasks.answer(SyncTasksUcDef, () => ok({ opened: 2, closed: 1 }));
    await run();

    expect(infos()).toEqual([
      expect.objectContaining({
        message: 'Сверка задач: открыто 2, закрыто 1',
        meta: { kind: QUESTIONNAIRE_TASK_KINDS.complete },
      }),
    ]);
  });
});
