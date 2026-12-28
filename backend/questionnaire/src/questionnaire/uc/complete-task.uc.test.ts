import { beforeEach, describe, expect, it } from 'bun:test';
import type { QuestionnaireState } from '@o-scl/domain/questionnaire';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import { CoreErrors, type DomainError, type Result } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { AbandonUc } from './abandon.uc';
import { AnswerUc } from './answer.uc';
import { KeepAnswerUc } from './keep-answer.uc';
import {
  likertState,
  makeEnv,
  pool,
  QUESTIONNAIRE,
  REQ,
  RESPONDENT,
  respondent,
  state,
  T0,
} from './questionnaire-uc.fixture';
import { SkipClarificationUc } from './skip-clarification.uc';

// Дело «Завершить анкету» у четырёх команд, которыми её заканчивают: сначала
// polis, потом своя запись; правило «что ждёт» — в домене.

type Env = ReturnType<typeof makeEnv>;
type Command = (env: Env) => Promise<Result<unknown, DomainError>>;

const ID = { questionnaireId: QUESTIONNAIRE };
const answer =
  (questionCode: string, code: string): Command =>
  ({ deps }) =>
    new AnswerUc(deps, QuestionnaireModuleDef).handle(
      { ...ID, questionCode, answer: code },
      respondent,
      REQ,
    );
const keep: Command = ({ deps }) =>
  new KeepAnswerUc(deps, QuestionnaireModuleDef).handle(
    { ...ID, questionCode: 'q2' },
    respondent,
    REQ,
  );
const skip: Command = ({ deps }) =>
  new SkipClarificationUc(deps, QuestionnaireModuleDef).handle(
    { ...ID, questionCode: 'q2' },
    respondent,
    REQ,
  );
const abandon: Command = ({ deps }) =>
  new AbandonUc(deps, QuestionnaireModuleDef).handle(ID, respondent, REQ);

const answers = [
  { questionCode: 'q1', answerCode: 'yes', answeredAt: T0 },
  { questionCode: 'q2', answerCode: 'ok', answeredAt: T0 },
];
/** Остался последний вопрос; `skip` — ещё и ждёт уточнения. */
const atLast = state('in_progress', { currentQuestionCode: 'q2', answers });
const clarifying = state('in_progress', {
  currentQuestionCode: 'q2',
  answers,
  awaitingClarification: true,
  questionPool: {
    questions: pool().questions.map((question) =>
      question.type === 'text'
        ? question
        : {
            ...question,
            answers: question.answers.map((it) => ({ ...it, withText: true })),
          },
    ),
  },
});

let env: Env;
const given = (questionnaire: QuestionnaireState) => {
  env = makeEnv();
  env.seed(questionnaire);
  env.polis.seed({
    kind: 'questionnaire.complete',
    key: QUESTIONNAIRE,
    personIds: [RESPONDENT],
  });
};
const closed = (outcome: string) => [
  [
    'closeAppTask',
    { kind: 'questionnaire.complete', key: QUESTIONNAIRE, outcome },
  ],
];

beforeEach(() => given(atLast));

describe('Дело «Завершить анкету»', () => {
  const finishing: [string, QuestionnaireState, Command, string][] = [
    ['последний ответ', atLast, answer('q2', 'ok'), 'done'],
    ['прежний ответ на последний вопрос', atLast, keep, 'done'],
    ['последний вопрос без уточнения', clarifying, skip, 'done'],
    ['анкету прервали', atLast, abandon, 'cancelled'],
  ];

  it.each(finishing)(
    '%s — закрыто под очередью',
    async (_, given_, run, outcome) => {
      given(given_);

      expectOk(await run(env));

      expect(env.polis.written).toEqual(closed(outcome) as never);
      expect(env.taskTurns.taken).toEqual(['tasks']);
    },
  );

  it.each(finishing)(
    '%s, а polis молчит — отказ, анкета прежняя',
    async (_, given_, run) => {
      given(given_);
      env.polis.silence();

      expectErr(await run(env), 'SERVICE_UNAVAILABLE');

      expect(env.stored()).toEqual(given_);
      expect(env.ctx.published).toEqual([]);
    },
  );

  it.each(finishing)(
    '%s, а polis закрывать отказался — записано, в журнале ошибка',
    async (_, given_, run) => {
      given(given_);
      env.polis.refuse(CoreErrors.SERVER_INTERNAL.make());

      expectOk(await run(env));

      expect(env.stored()).not.toEqual(given_);
      expect(env.ctx.logs).toMatchObject([
        { level: 'error', meta: { key: QUESTIONNAIRE } },
      ]);
    },
  );

  it('ответ посередине сохраняется и при молчащем polis: дело не меняется', async () => {
    given(state('in_progress'));
    env.polis.silence();

    expectOk(await answer('q1', 'yes')(env));

    expect(env.stored()).toMatchObject({ currentQuestionCode: 'q2' });
  });

  it('повторное прерывание и отказ от likert-анкеты polis не зовут', async () => {
    for (const questionnaire of [state('abandoned'), likertState('invited')]) {
      given(questionnaire);
      env.polis.silence();

      expectOk(await abandon(env));
    }
  });
});
