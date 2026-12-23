import type { LikertQuestionPool } from './likert/likert-question';
import type { ChoiceQuestion, Question, QuestionnairePool } from './question';
import type { QuestionnaireState } from './questionnaire.state';

/** Общие данные тестов домена анкет: идентификаторы, время, пулы, состояния. */
export const QUESTIONNAIRE = '00000000-0000-4000-8000-000000000042';
export const RESPONDENT = '00000000-0000-4000-8000-000000000007';
export const OTHER_USER = '00000000-0000-4000-8000-000000000008';
export const MODERATOR_USER = '00000000-0000-4000-8000-000000000009';
export const COURSE = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';

export const HOUR = 60 * 60 * 1000;
export const T0 = Date.UTC(2026, 5, 1, 10);
export const T1 = T0 + 60_000;

export const OWNER_INFO = { courseId: COURSE };
export const LIKERT_OWNER_INFO = {
  context: 'module_completed',
  role: 'student_student',
  subjectId: OTHER_USER,
  triggerEvent: {
    type: 'module_completed',
    aggregateId: '00000000-0000-4000-8000-000000000010',
  },
};

export type StandardState = Extract<QuestionnaireState, { kind: 'standard' }>;

const single = (
  questionCode: string,
  answers: [string, string][],
): ChoiceQuestion => ({
  question: `Вопрос ${questionCode}`,
  questionCode,
  type: 'choice',
  multiple: false,
  answers: answers.map(([answerCode, answer]) => ({ answerCode, answer })),
});

/** Пул из двух вопросов с одиночным выбором: q1 (yes/no) → q2 (ok). */
export function simplePool(
  extra: Partial<QuestionnairePool> = {},
): QuestionnairePool {
  return {
    inviteText: 'Приглашаем пройти опрос',
    whyText: 'Это улучшит твои метрики',
    questions: [
      single('q1', [
        ['yes', 'Да'],
        ['no', 'Нет'],
      ]),
      single('q2', [['ok', 'OK']]),
    ],
    ...extra,
  };
}

/** Пул: одиночный (q1) → множественный (q2) → текстовый (q3). */
export function mixedPool(): QuestionnairePool {
  return {
    inviteText: 'Приглашаем пройти опрос',
    questions: [
      single('q1', [
        ['yes', 'Да'],
        ['no', 'Нет'],
      ]),
      {
        question: 'Что интересно?',
        questionCode: 'q2',
        type: 'choice',
        multiple: true,
        answers: [
          { answerCode: 'fe', answer: 'Фронтенд' },
          { answerCode: 'be', answer: 'Бэкенд' },
        ],
      },
      { question: 'Расскажи о себе', questionCode: 'q3', type: 'text' },
    ],
  };
}

/** Вариант «Другое» с уточнением текстом. */
const OTHER_OPTION = { answerCode: 'other', answer: 'Другое', withText: true };

/**
 * Пул с «Другое»: одиночный q1 (yes / other) → множественный q2
 * (fe / be / other) → одиночный q3 (ok).
 */
export function clarifyPool(): QuestionnairePool {
  return {
    questions: [
      {
        ...single('q1', [['yes', 'Да']]),
        answers: [{ answerCode: 'yes', answer: 'Да' }, OTHER_OPTION],
      },
      {
        question: 'Что интересно?',
        questionCode: 'q2',
        type: 'choice',
        multiple: true,
        answers: [
          { answerCode: 'fe', answer: 'Фронтенд' },
          { answerCode: 'be', answer: 'Бэкенд' },
          OTHER_OPTION,
        ],
      },
      single('q3', [['ok', 'OK']]),
    ],
  };
}

/** Пул из одного одиночного вопроса q1 (yes / other с уточнением). */
export function lastOtherPool(): QuestionnairePool {
  return {
    questions: [
      {
        ...single('q1', [['yes', 'Да']]),
        answers: [{ answerCode: 'yes', answer: 'Да' }, OTHER_OPTION],
      },
    ],
  };
}

/**
 * Цепочка условий: q1 (a/b) → q2 (x/y, при q1 = a) → q3 (m/n, при q2 = x) →
 * q4 (ok, всегда).
 */
export function chainPool(): QuestionnairePool {
  return {
    questions: [
      single('q1', [
        ['a', 'А'],
        ['b', 'Б'],
      ]),
      {
        ...single('q2', [
          ['x', 'Икс'],
          ['y', 'Игрек'],
        ]),
        condition: { questionCode: 'q1', answerCodes: ['a'] },
      },
      {
        ...single('q3', [
          ['m', 'М'],
          ['n', 'Н'],
        ]),
        condition: { questionCode: 'q2', answerCodes: ['x'] },
      },
      single('q4', [['ok', 'OK']]),
    ],
  };
}

/** Пул likert: две подкатегории по умолчанию. */
export function likertPool(
  questions: LikertQuestionPool['questions'] = [
    {
      questionCode: 'm1',
      question: 'Пишет код чисто',
      likertMapping: {
        category: 'professional_skills',
        subcategory: 'work_quality',
        weight: 1,
      },
    },
    {
      questionCode: 'm2',
      question: 'Думает алгоритмами',
      likertMapping: {
        category: 'professional_skills',
        subcategory: 'algorithmic_thinking',
        weight: 1,
      },
    },
  ],
): LikertQuestionPool {
  return { questions };
}

/**
 * Миниатюра реального пула курса: 11 вопросов, три условных от `intensity`.
 * Маршрут зависит от ветки: до ответа на `intensity` — 8, base — 10, intensive — 9.
 */
export const jumpQuestions = (): Question[] => [
  {
    question: 'Как ты нашел нас?',
    questionCode: 'how_found',
    type: 'choice',
    multiple: true,
    answers: [{ answer: 'Телеграм', answerCode: 'telegram' }],
  },
  {
    question: 'Почему мы заинтересовали?',
    questionCode: 'interest_reason',
    type: 'choice',
    multiple: true,
    answers: [{ answer: 'Профессионалы', answerCode: 'professionals' }],
  },
  {
    question: 'Опыт?',
    questionCode: 'experience',
    type: 'choice',
    multiple: false,
    answers: [{ answer: 'Новичок', answerCode: 'beginner' }],
  },
  {
    question: 'Язык?',
    questionCode: 'language',
    type: 'choice',
    multiple: false,
    answers: [{ answer: 'JS/TS', answerCode: 'js_ts' }],
  },
  {
    question: 'Формат?',
    questionCode: 'format',
    type: 'choice',
    multiple: false,
    answers: [{ answer: 'Офлайн', answerCode: 'offline' }],
  },
  {
    question: 'Темп и цели?',
    questionCode: 'goals',
    type: 'choice',
    multiple: false,
    answers: [{ answer: 'Fullstack', answerCode: 'fullstack' }],
  },
  {
    question: 'Интенсивность?',
    questionCode: 'intensity',
    type: 'choice',
    multiple: false,
    answers: [
      { answer: 'Базовый', answerCode: 'base' },
      { answer: 'Интенсивный', answerCode: 'intensive' },
    ],
  },
  {
    question: 'Дни недели?',
    questionCode: 'base_days',
    type: 'choice',
    multiple: true,
    condition: { questionCode: 'intensity', answerCodes: ['base'] },
    answers: [{ answer: 'Пн', answerCode: 'mon' }],
  },
  {
    question: 'Время занятий?',
    questionCode: 'base_time',
    type: 'choice',
    multiple: true,
    condition: { questionCode: 'intensity', answerCodes: ['base'] },
    answers: [{ answer: '9-11 утра', answerCode: '9_11' }],
  },
  {
    question: 'Время занятий?',
    questionCode: 'intensive_time',
    type: 'choice',
    multiple: false,
    condition: { questionCode: 'intensity', answerCodes: ['intensive'] },
    answers: [{ answer: 'До обеда', answerCode: 'before_noon' }],
  },
  {
    question: 'Чего хочешь достичь?',
    questionCode: 'goal_text',
    type: 'text',
  },
];

export const jumpPool = (): QuestionnairePool => ({
  questions: jumpQuestions(),
});

export const standardInput = (
  pool: QuestionnairePool = simplePool(),
  ownerInfo: Record<string, unknown> = OWNER_INFO,
) => ({ uuid: QUESTIONNAIRE, respondentId: RESPONDENT, pool, ownerInfo });

export const likertInput = (
  pool: LikertQuestionPool = likertPool(),
  ownerInfo: Record<string, unknown> = LIKERT_OWNER_INFO,
) => ({ uuid: QUESTIONNAIRE, respondentId: RESPONDENT, pool, ownerInfo });

/** Состояние обычной анкеты в хранилище; создана и обновлена в `T0`. */
export const stored = (
  status: StandardState['status'],
  extra: Partial<StandardState> = {},
): StandardState => ({
  kind: 'standard',
  uuid: QUESTIONNAIRE,
  respondentId: RESPONDENT,
  status,
  currentQuestionCode: status === 'in_progress' ? 'q1' : null,
  answers: [],
  questionPool: simplePool(),
  ownerInfo: OWNER_INFO,
  completedAt: null,
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

/** Общие поля payload событий анкеты (`ref` контракта). */
export const refOf = <K extends 'standard' | 'likert' = 'standard'>(
  kind: K = 'standard' as K,
  ownerInfo: Record<string, unknown> = kind === 'standard'
    ? OWNER_INFO
    : LIKERT_OWNER_INFO,
) => ({
  questionnaireId: QUESTIONNAIRE,
  respondentId: RESPONDENT,
  kind,
  ownerInfo,
});
