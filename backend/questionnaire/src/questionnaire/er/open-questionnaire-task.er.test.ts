import { beforeEach, describe, expect, it } from 'bun:test';
import {
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireEvents,
  QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import { OpenTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  StubFacade,
  TEST_NOW,
} from 'dmg-core/testing';
import {
  COURSE,
  makeEnv,
  OWNER_INFO,
  QUESTIONNAIRE,
  RESPONDENT,
} from '../uc/questionnaire-uc.fixture';
import { OpenQuestionnaireTaskEr } from './open-questionnaire-task.er';

// Анкета запущена → задача «Завершить анкету» её респонденту через фасад задач
// (`StubFacade` по Def, ARC-06): только обычная анкета, курс — из `ownerInfo`.
// Ветки открытия (новая, обновлённая, повтор) держит `TaskOpeningDcs`.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;
/** Открытые задачи глазами стаба: вход `openTasks`, без повторов. */
let opened: Set<string>;

beforeEach(() => {
  env = makeEnv();
  opened = new Set();
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, (input) => {
    opened.add(JSON.stringify(input));
    return ok({});
  });
});

const er = () =>
  new OpenQuestionnaireTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    QuestionnaireModuleDef,
  );

function started(
  kind: 'standard' | 'likert' = 'standard',
  ownerInfo: Record<string, unknown> = OWNER_INFO,
) {
  return {
    ...QuestionnaireEvents.started.make({
      questionnaireId: QUESTIONNAIRE,
      respondentId: RESPONDENT,
      kind,
      ownerInfo,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: QUESTIONNAIRE,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  } as const;
}

const received = () =>
  tasks.received.map(({ def, input }) => [def.name, input]);

describe('OpenQuestionnaireTaskEr', () => {
  it('started обычной анкеты → openTasks респонденту с анкетой и курсом от имени системы, тихо (своё действие)', async () => {
    expectOk(await er().handle(started()));

    expect(received()).toEqual([
      [
        'openTasks',
        {
          kind: QUESTIONNAIRE_TASK_KINDS.complete,
          key: QUESTIONNAIRE,
          refs: { questionnaireId: QUESTIONNAIRE, courseId: COURSE },
          executorIds: [RESPONDENT],
          quiet: true,
        },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
  });

  it.each([
    ['курса нет', {}],
    ['курс не строка', { courseId: 42 }],
    ['курс — пустая строка', { courseId: '' }],
    ['курс не uuid', { courseId: 'js-basics' }],
  ])('%s → refs без курса', async (_, ownerInfo) => {
    expectOk(await er().handle(started('standard', ownerInfo)));

    expect(received()).toEqual([
      [
        'openTasks',
        {
          kind: QUESTIONNAIRE_TASK_KINDS.complete,
          key: QUESTIONNAIRE,
          refs: { questionnaireId: QUESTIONNAIRE },
          executorIds: [RESPONDENT],
          quiet: true,
        },
      ],
    ]);
  });

  it('started likert-анкеты → задачи нет, вызовов нет', async () => {
    expectOk(await er().handle(started('likert')));

    expect(tasks.received).toEqual([]);
  });

  it('отказ модуля задач → ошибка реакции и запись в лог', async () => {
    tasks.answer(OpenTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(started()), 'SERVER_INTERNAL');

    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'openQuestionnaireTask',
      }),
    );
  });

  it('повтор started с новым eventId — та же задача, событий нет', async () => {
    const reaction = er();
    await expect(
      expectIdempotentReaction({
        event: started(),
        deliver: (event) => reaction.handle(event),
        published: env.ctx.published,
        state: () => [...opened],
      }),
    ).resolves.toBeUndefined();
  });
});
