import { beforeEach, describe, expect, it } from 'bun:test';
import {
  QuestionnaireModuleDef,
  SyncQuestionnaireTasksJobDef,
} from '@o-scl/domain/questionnaire/contract';
import { Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import {
  COURSE,
  HOUR,
  likertState,
  makeEnv,
  OTHER_QUESTIONNAIRE,
  OTHER_USER,
  QUESTIONNAIRE,
  RESPONDENT,
  SCHOOL_POLIS,
  state,
  T0,
} from '../uc/questionnaire-uc.fixture';
import { SyncQuestionnaireTasksJob } from './sync-questionnaire-tasks.job';

// Сверка дел анкет с polis: полный тихий список по правилу «что ждёт» —
// `QuestionnaireCompleteTask`, оно же у команд; само правило — в домене.

const KIND = 'questionnaire.complete';
const EARLIER = T0 - 48 * HOUR;

let env: ReturnType<typeof makeEnv>;
beforeEach(() => {
  env = makeEnv();
});

const run = async () =>
  expectOk(
    await new SyncQuestionnaireTasksJob(
      env.deps,
      QuestionnaireModuleDef,
    ).handle(Trace.forJob(SyncQuestionnaireTasksJobDef)),
  );
const lines = (level: string) =>
  env.ctx.logs.flatMap((l) =>
    l.level === level && l.source === 'syncQuestionnaireTasks'
      ? [l.message]
      : [],
  );

describe('SyncQuestionnaireTasksJob', () => {
  it('все начатые обычные анкеты — одним тихим списком, под очередью', async () => {
    env.seed(
      state('in_progress'),
      state('in_progress', {
        uuid: OTHER_QUESTIONNAIRE,
        respondentId: OTHER_USER,
        ownerInfo: {},
        createdAt: EARLIER,
        updatedAt: T0,
      }),
      state('completed', {
        uuid: '00000000-0000-4000-8000-000000000044',
        completedAt: T0,
      }),
      likertState('in_progress', {
        uuid: '00000000-0000-4000-8000-000000000045',
      }),
    );

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    const row = { text: 'Закончить анкету', polisId: SCHOOL_POLIS };
    expect(env.polis.written).toEqual([
      [
        'syncAppTasks',
        {
          kind: KIND,
          items: [
            {
              ...row,
              key: QUESTIONNAIRE,
              refs: { questionnaireId: QUESTIONNAIRE, courseId: COURSE },
              personIds: [RESPONDENT],
              since: T0,
            },
            {
              ...row,
              key: OTHER_QUESTIONNAIRE,
              refs: { questionnaireId: OTHER_QUESTIONNAIRE },
              personIds: [OTHER_USER],
              since: EARLIER,
            },
          ],
          quiet: true,
        },
      ],
    ]);
    expect(env.taskTurns.taken).toEqual(['tasks']);
    expect(lines('info')).toEqual(['Сверка задач: открыто 2, закрыто 0']);
  });

  it('анкет нет — пустой список: лишнее закрыто; второй раз молча', async () => {
    env.polis.seed({ kind: KIND, key: QUESTIONNAIRE, personIds: [RESPONDENT] });

    await run();
    await run();

    expect(env.polis.opened()).toEqual([]);
    expect(lines('info')).toEqual(['Сверка задач: открыто 0, закрыто 1']);
  });

  it('у открытого дела другой миг — закрыто и открыто заново', async () => {
    env.seed(state('in_progress'));
    env.polis.seed({
      ...{ kind: KIND, key: QUESTIONNAIRE, personIds: [RESPONDENT] },
      since: EARLIER,
    });

    await run();

    expect(env.polis.opened()).toEqual([
      expect.objectContaining({ key: QUESTIONNAIRE, since: T0 }),
    ]);
  });

  it('polis молчит — шаг не прошёл, в журнале ошибка', async () => {
    env.polis.silence();

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(lines('error')).toHaveLength(1);
  });
});
