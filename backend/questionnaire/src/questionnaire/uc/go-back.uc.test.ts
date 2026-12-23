import { beforeEach, describe, expect, it } from 'bun:test';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { QuestionnaireUser } from '../../questionnaire.module';
import { GoBackUc } from './go-back.uc';
import {
  MISSING,
  makeEnv,
  moderator,
  QUESTIONNAIRE,
  REQ,
  respondent,
  state,
  T0,
} from './questionnaire-uc.fixture';

// UC `goBack`: возврат к предыдущему вопросу маршрута. Policy — `isRespondent`.
// Решения по маршруту — в агрегате (`questionnaire.ar.test.ts`); здесь —
// проводка: загрузка, запись, вход, доступ (TST-03).

let env: ReturnType<typeof makeEnv>;
const run = (input: unknown, caller: Caller<QuestionnaireUser> = respondent) =>
  new GoBackUc(env.deps, QuestionnaireModuleDef).handle(input, caller, REQ);
const to = (questionCode: string) => ({
  questionnaireId: QUESTIONNAIRE,
  questionCode,
});
const untouched = () => {
  expect(env.questionnaires.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

const AFTER_FIRST = {
  currentQuestionCode: 'q2',
  answers: [{ questionCode: 'q1', answerCode: 'yes', answeredAt: T0 - 1000 }],
};

beforeEach(() => {
  env = makeEnv();
  env.seed(state('in_progress', AFTER_FIRST));
});

describe('GoBackUc', () => {
  it('возврат пишется: выход {}, текущий — предыдущий, ответы целы, событий нет', async () => {
    expect(expectOk(await run(to('q2')))).toEqual({});
    expect(env.stored()).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q1',
      updatedAt: T0,
      answers: AFTER_FIRST.answers,
    });
    expect(env.questionnaires.saved).toHaveLength(1);
    expect(env.ctx.published).toEqual([]);
  });

  it('первый вопрос — QUESTIONNAIRE_NO_PREVIOUS_QUESTION, ничего не записано', async () => {
    env.seed(state('in_progress'));
    expectErr(await run(to('q1')), 'QUESTIONNAIRE_NO_PREVIOUS_QUESTION');
    untouched();
  });

  it('анкеты нет — QUESTIONNAIRE_NOT_FOUND с payload', async () => {
    const error = expectErr(
      await run({ ...to('q2'), questionnaireId: MISSING }),
      'QUESTIONNAIRE_NOT_FOUND',
    );
    expect(error.payload).toEqual({ questionnaireId: MISSING });
    untouched();
  });
});

describe('GoBackUc — доступ (isRespondent)', () => {
  // Чужого человека не пускает и `canAccess`; модератора — только `isRespondent`.
  it('модератор — ACCESS_DENIED, ничего не записано', async () => {
    expectErr(await run(to('q2'), moderator), 'ACCESS_DENIED');
    untouched();
  });
});
