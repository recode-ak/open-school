import { beforeEach, describe, expect, it } from 'bun:test';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import { expectOk } from 'dmg-core/testing';
import { GetCourseAnswersUc } from './get-course-answers.uc';
import {
  COURSE,
  likertState,
  makeEnv,
  OTHER_USER,
  REQ,
  RESPONDENT,
  state,
  systemFor,
  T0,
} from './questionnaire-uc.fixture';

// А-3 брифа Ф3: проводка выборки (завершённые обычные анкеты респондента) и
// выбора `CourseAnswersDqs`; сам выбор и подписи — А-1, А-2 домена.

const A = '00000000-0000-4000-8000-0000000000a1';
const answers = [{ questionCode: 'q1', answerCode: 'yes', answeredAt: T0 }];

let env: ReturnType<typeof makeEnv>;
const run = () =>
  new GetCourseAnswersUc(env.deps, QuestionnaireModuleDef).handle(
    { respondentId: RESPONDENT, courseIds: [COURSE] },
    systemFor(OTHER_USER),
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('GetCourseAnswersUc', () => {
  it('завершённая анкета респондента по курсу — ответы с курсом и моментом', async () => {
    env.seed(state('completed', { uuid: A, completedAt: T0 + 7, answers }));

    expect(expectOk(await run())).toStrictEqual({
      questionnaire: {
        questionnaireId: A,
        courseId: COURSE,
        completedAt: T0 + 7,
        answers: [{ question: 'Q1', choices: ['Да'] }],
      },
    });
  });

  it.each([
    ['начатая', state('in_progress', { uuid: A, answers })],
    ['прерванная', state('abandoned', { uuid: A, answers })],
    [
      'Лайкерт с курсом',
      likertState('completed', {
        uuid: A,
        completedAt: T0,
        ownerInfo: { courseId: COURSE },
      }),
    ],
    [
      'чужого респондента',
      state('completed', {
        uuid: A,
        respondentId: OTHER_USER,
        completedAt: T0,
        answers,
      }),
    ],
  ])('%s — анкеты нет', async (_, stored) => {
    env.seed(stored);

    expect(expectOk(await run())).toStrictEqual({});
  });
});
