import { describe, expect, it } from 'bun:test';
import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import {
  RemindIdleQuestionnairesJobDef,
  StartQuestionnaireUcDef,
} from '@o-scl/domain/questionnaire/contract';
import { ModuleFacades, Trace } from 'dmg-core/app';
import {
  expectOk,
  testAppContext,
  testTrace,
  useTempDir,
} from 'dmg-core/testing';
import { QuestionnaireJsonRepo } from './infra/questionnaire.json-repo';
import {
  HOUR,
  OWNER_INFO,
  pool,
  RESPONDENT,
  SCHOOL_POLIS,
  state,
  systemFor,
  T0,
} from './questionnaire/uc/questionnaire-uc.fixture';
import { createQuestionnaireModule } from './questionnaire.module';

// Smoke модуля (D-127): модуль собран на настоящем json-репозитории во
// временном каталоге и пишет на диск — одна команда через `dispatch` (дело
// уходит в polis через фасад), один `runJob`. Сценарии UC и Job — в их тестах,
// связь с настоящим polis — в тесте сборки.

const dir = useTempDir('questionnaire-module-');
const file = () => dir().file('questionnaires.json');

function makeModule() {
  const ctx = testAppContext({ at: T0 });
  const polis = new AppTasksFake();
  const module = createQuestionnaireModule({
    app: ctx.app,
    facades: new ModuleFacades([polis.facade]),
    questionnaires: new QuestionnaireJsonRepo(file()),
    taskTurns: new TaskTurnsFake(),
    schoolPolisId: SCHOOL_POLIS,
  });
  return { module, ctx, polis };
}

/** Анкеты респондента с диска — новым экземпляром репозитория, а не тем, что у модуля. */
const fromDisk = () =>
  new QuestionnaireJsonRepo(file()).findByRespondent(RESPONDENT);

describe('createQuestionnaireModule', () => {
  it('dispatch: startQuestionnaire пишет анкету на диск, дело — в polis', async () => {
    const { module, polis } = makeModule();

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
    expect(polis.opened()).toEqual([
      expect.objectContaining({ key: started.questionnaireId }),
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
