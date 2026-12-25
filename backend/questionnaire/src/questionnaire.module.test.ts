import { describe, expect, it } from 'bun:test';
import {
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireEvents,
  RemindIdleQuestionnairesJobDef,
  StartQuestionnaireUcDef,
} from '@o-scl/domain/questionnaire/contract';
import { OpenTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import {
  AwaitingBus,
  expectOk,
  StubFacade,
  TEST_NOW,
  testAppContext,
  testTrace,
  useTempDir,
} from 'dmg-core/testing';
import { QuestionnaireJsonRepo } from './infra/questionnaire.json-repo';
import {
  HOUR,
  OWNER_INFO,
  pool,
  QUESTIONNAIRE,
  RESPONDENT,
  state,
  systemFor,
  T0,
} from './questionnaire/uc/questionnaire-uc.fixture';
import { createQuestionnaireModule } from './questionnaire.module';

// Smoke модуля (D-127): модуль собран на настоящем json-репозитории во
// временном каталоге и пишет на диск — одна команда через `dispatch`, одна
// доставка события через `subscribe` (реакции задачи «Завершить анкету» —
// модуль задач за стабом фасада), один `runJob`. Сценарии UC и ER — в их
// тестах, связь с настоящим модулем задач — в тесте сборки.

const dir = useTempDir('questionnaire-module-');
const file = () => dir().file('questionnaires.json');

function makeModule() {
  const ctx = testAppContext({ at: T0 });
  const bus = new AwaitingBus();
  const tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () =>
    ok({}),
  );
  const module = createQuestionnaireModule({
    app: { ...ctx.app, bus },
    facades: new ModuleFacades([tasks]),
    questionnaires: new QuestionnaireJsonRepo(file()),
  });
  return { module, ctx, bus, tasks };
}

/** Анкеты респондента с диска — новым экземпляром репозитория, а не тем, что у модуля. */
const fromDisk = () =>
  new QuestionnaireJsonRepo(file()).findByRespondent(RESPONDENT);

describe('createQuestionnaireModule', () => {
  it('dispatch: startQuestionnaire пишет анкету на диск', async () => {
    const { module } = makeModule();

    const started = expectOk(
      await module.dispatch(
        StartQuestionnaireUcDef.command({
          pool: pool(),
          ownerInfo: OWNER_INFO,
        }),
        systemFor(),
        testTrace(),
      ),
    );

    const [saved] = await fromDisk();
    expect(saved?.view()).toMatchObject({
      uuid: started.questionnaireId,
      status: 'in_progress',
    });
  });

  it('subscribe: questionnaire.started на шине — фасад задач получил openTasks', async () => {
    const { module, bus, tasks } = makeModule();
    const off = module.subscribe();

    bus.publish({
      ...QuestionnaireEvents.started.make({
        questionnaireId: QUESTIONNAIRE,
        respondentId: RESPONDENT,
        kind: 'standard',
        ownerInfo: OWNER_INFO,
      }),
      eventId: crypto.randomUUID(),
      occurredAt: TEST_NOW,
      aggregateId: QUESTIONNAIRE,
      cause: { kind: 'request', requestId: 'r-1' },
      correlationId: 'c-1',
    });
    await bus.delivered();
    off();

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        expect.objectContaining({
          kind: QUESTIONNAIRE_TASK_KINDS.complete,
          key: QUESTIONNAIRE,
        }),
      ],
    ]);
  });

  it('runJob: анкета, простаивающая сутки, получает напоминание — флаг записан на диск, анкета в работе', async () => {
    await Bun.write(file(), JSON.stringify([state('in_progress')]));
    const { module, ctx } = makeModule();
    ctx.setNow(T0 + 24 * HOUR);

    const report = await module.runJob(
      RemindIdleQuestionnairesJobDef,
      Trace.forJob(RemindIdleQuestionnairesJobDef),
    );

    expect(expectOk(report)).toEqual({ processed: 1, failed: 0 });
    const [saved] = await fromDisk();
    expect(saved?.view()).toMatchObject({
      status: 'in_progress',
      continueInvitedAt: T0 + 24 * HOUR,
    });
  });
});
