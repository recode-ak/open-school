import { beforeEach, describe, expect, it } from 'bun:test';
import type { QuestionnairePool } from '@o-scl/domain/questionnaire';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { QuestionnaireUser } from '../../questionnaire.module';
import { AnswerUc } from './answer.uc';
import {
  MISSING,
  makeEnv,
  moderator,
  OWNER_INFO,
  QUESTIONNAIRE,
  REQ,
  RESPONDENT,
  respondent,
  state,
  T0,
} from './questionnaire-uc.fixture';

// UC `answer`: ответ на текущий вопрос по коду вопроса. Policy — `isRespondent`:
// модератор за респондента не отвечает. Правила ответа — в агрегате
// (`questionnaire.ar.test.ts`); здесь — проводка: загрузка, запись, отказ Ar,
// событие завершения, доступ (TST-03).

let env: ReturnType<typeof makeEnv>;
const run = (input: unknown, caller: Caller<QuestionnaireUser> = respondent) =>
  new AnswerUc(env.deps, QuestionnaireModuleDef).handle(input, caller, REQ);
const to = (questionCode: string, answer: unknown) => ({
  questionnaireId: QUESTIONNAIRE,
  questionCode,
  answer,
});
const untouched = () => {
  expect(env.questionnaires.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

/** Пул: множественный q1 → текстовый q2. */
const multiplePool = (): QuestionnairePool => ({
  questions: [
    {
      question: 'Что интересно?',
      questionCode: 'q1',
      type: 'choice',
      multiple: true,
      answers: [
        { answer: 'Фронтенд', answerCode: 'fe' },
        { answer: 'Бэкенд', answerCode: 'be' },
      ],
    },
    { question: 'О себе', questionCode: 'q2', type: 'text' },
  ],
});

beforeEach(() => {
  env = makeEnv();
  env.seed(state('in_progress'));
});

describe('AnswerUc — принятые ответы', () => {
  it('ответ пишется: выход {}, следующий вопрос текущий, событий нет', async () => {
    expect(expectOk(await run(to('q1', 'yes')))).toEqual({});
    expect(env.stored()).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q2',
      updatedAt: T0,
      answers: [{ questionCode: 'q1', answerCode: 'yes', answeredAt: T0 }],
    });
    expect(env.questionnaires.saved).toHaveLength(1);
    expect(env.ctx.published).toEqual([]);
  });

  it('последний ответ: анкета completed, событие completed без answers', async () => {
    expectOk(await run(to('q1', 'yes')));
    expectOk(await run(to('q2', 'ok')));
    expect(env.stored()).toMatchObject({
      status: 'completed',
      completedAt: T0,
      currentQuestionCode: null,
    });
    expect(env.events()).toEqual([
      [
        'questionnaire.questionnaire.completed',
        {
          questionnaireId: QUESTIONNAIRE,
          respondentId: RESPONDENT,
          kind: 'standard',
          ownerInfo: OWNER_INFO,
        },
      ],
    ]);
  });

  it('множественный выбор массивом кодов и текст принимаются входом', async () => {
    env.seed(state('in_progress', { questionPool: multiplePool() }));
    expectOk(await run(to('q1', ['fe', 'be'])));
    expectOk(await run(to('q2', 'Я разработчик')));
    expect(env.stored().answers).toEqual([
      { questionCode: 'q1', answerCode: 'fe,be', answeredAt: T0 },
      {
        questionCode: 'q2',
        answerCode: 'text',
        answerText: 'Я разработчик',
        answeredAt: T0,
      },
    ]);
  });
});

describe('AnswerUc — отказы', () => {
  it('анкеты нет — QUESTIONNAIRE_NOT_FOUND с payload, ничего не записано', async () => {
    const error = expectErr(
      await run({ ...to('q1', 'yes'), questionnaireId: MISSING }),
      'QUESTIONNAIRE_NOT_FOUND',
    );
    expect(error.payload).toEqual({ questionnaireId: MISSING });
    untouched();
  });

  it('повтор ответа после принятия — отказ Ar QUESTION_NOT_CURRENT проходит наружу, второй ответ не записан', async () => {
    expectOk(await run(to('q1', 'yes')));
    expectErr(await run(to('q1', 'yes')), 'QUESTIONNAIRE_QUESTION_NOT_CURRENT');
    expect(env.stored().answers).toHaveLength(1);
    expect(env.questionnaires.saved).toHaveLength(1);
    expect(env.ctx.published).toEqual([]);
  });
});

describe('AnswerUc — доступ (isRespondent)', () => {
  // Чужого человека не пускает и `canAccess`; модератора — только `isRespondent`.
  it('модератор — ACCESS_DENIED, ответ не записан и не опубликован', async () => {
    expectErr(await run(to('q1', 'yes'), moderator), 'ACCESS_DENIED');
    untouched();
    expect(env.stored().answers).toEqual([]);
  });
});
