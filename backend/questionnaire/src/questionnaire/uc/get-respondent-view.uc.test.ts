import { beforeEach, describe, expect, it } from 'bun:test';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { QuestionnaireUser } from '../../questionnaire.module';
import { GetRespondentViewUc } from './get-respondent-view.uc';
import {
  MISSING,
  makeEnv,
  moderator,
  outsider,
  QUESTIONNAIRE,
  REQ,
  respondent,
  state,
  T0,
} from './questionnaire-uc.fixture';

// UC `getRespondentView`: то, что видит респондент — вид `RespondentView`, не
// состояние анкеты. Читает респондент или модератор (`canAccess`); ничего не пишет.

let env: ReturnType<typeof makeEnv>;
const run = (
  caller: Caller<QuestionnaireUser> = respondent,
  questionnaireId: string = QUESTIONNAIRE,
) =>
  new GetRespondentViewUc(env.deps, QuestionnaireModuleDef).handle(
    { questionnaireId },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('GetRespondentViewUc', () => {
  it('in_progress: верх, тексты пула и текущий вопрос с прогрессом', async () => {
    env.seed(state('in_progress'));
    expect(expectOk(await run())).toStrictEqual({
      questionnaireId: QUESTIONNAIRE,
      kind: 'standard',
      status: 'in_progress',
      inviteText: 'Приглашаем пройти опрос',
      whyText: 'Это улучшит твои метрики',
      question: {
        code: 'q1',
        kind: 'single',
        text: 'Q1',
        options: [
          { code: 'yes', label: 'Да' },
          { code: 'no', label: 'Нет' },
        ],
        index: 1,
        total: 2,
      },
    });
  });

  it('на втором вопросе с «Другое» в ожидании уточнения: withText, clarifying и hasPrevious проходят схему выхода', async () => {
    env.seed(
      state('in_progress', {
        currentQuestionCode: 'q2',
        questionPool: {
          questions: [
            {
              question: 'Q1',
              questionCode: 'q1',
              type: 'choice',
              multiple: false,
              answers: [{ answer: 'Да', answerCode: 'yes' }],
            },
            {
              question: 'Q2',
              questionCode: 'q2',
              type: 'choice',
              multiple: false,
              answers: [
                { answer: 'Другое', answerCode: 'other', withText: true },
              ],
            },
          ],
        },
        answers: [
          { questionCode: 'q1', answerCode: 'yes', answeredAt: T0 - 2000 },
          { questionCode: 'q2', answerCode: 'other', answeredAt: T0 - 1000 },
        ],
        awaitingClarification: true,
      }),
    );
    const { question } = expectOk(await run());
    expect(question).toMatchObject({
      code: 'q2',
      options: [{ code: 'other', label: 'Другое', withText: true }],
      clarifying: true,
      hasPrevious: true,
    });
  });

  it('модератор читает чужую анкету', async () => {
    env.seed(state('in_progress'));
    expect(expectOk(await run(moderator)).questionnaireId).toBe(QUESTIONNAIRE);
  });

  it('чужой человек — ACCESS_DENIED', async () => {
    env.seed(state('in_progress'));
    expectErr(await run(outsider), 'ACCESS_DENIED');
  });

  it('анкеты нет — QUESTIONNAIRE_NOT_FOUND с payload', async () => {
    const error = expectErr(
      await run(respondent, MISSING),
      'QUESTIONNAIRE_NOT_FOUND',
    );
    expect(error.payload).toEqual({ questionnaireId: MISSING });
  });
});
