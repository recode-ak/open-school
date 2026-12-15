import { F } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireStatus } from './questionnaire.state';

// ── Входы операций Ar ──

/** Ответ на текущий вопрос: код, массив кодов (множественный) или текст. */
export type QuestionnaireAnswer = {
  readonly questionCode: string;
  readonly answer: string | readonly string[];
};

/** Вход навигационных операций: код вопроса, который респондент считает текущим. */
export type QuestionnaireNavigation = { readonly questionCode: string };

// ── Ответ респондента (respondentView) ──

/** Вопрос текущего шага для экрана респондента. */
export const RespondentQuestionSchema = v.object({
  code: v.pipe(v.string(), v.description('Код вопроса')),
  kind: v.pipe(
    v.picklist(['single', 'multiple', 'text']),
    v.description('Вид вопроса: один выбор, несколько или свободный текст'),
  ),
  text: v.pipe(v.string(), v.description('Текст вопроса')),
  options: v.pipe(
    v.array(
      v.object({
        code: v.pipe(v.string(), v.description('Код варианта ответа')),
        label: v.pipe(v.string(), v.description('Текст варианта ответа')),
        withText: v.optional(
          v.pipe(
            v.literal(true),
            v.description('Вариант требует уточнения текстом'),
          ),
        ),
      }),
    ),
    v.description('Варианты ответа; у текстового вопроса пусто'),
  ),
  index: v.pipe(
    v.number(),
    v.integer(),
    v.description('Позиция вопроса на маршруте анкеты (с 1)'),
  ),
  total: v.pipe(
    v.number(),
    v.integer(),
    v.description('Длина маршрута анкеты'),
  ),
  answer: v.optional(
    v.pipe(
      v.object({
        codes: v.pipe(
          v.array(v.string()),
          v.description('Коды выбранных вариантов; у текстового вопроса пусто'),
        ),
        text: v.optional(
          v.pipe(
            v.string(),
            v.description('Уточнение к выбору или ответ на текстовый вопрос'),
          ),
        ),
      }),
      v.description('Прежний ответ респондента на этот вопрос'),
    ),
  ),
  clarifying: v.optional(
    v.pipe(
      v.literal(true),
      v.description('Ждётся уточнение к выбранному варианту'),
    ),
  ),
  hasPrevious: v.optional(
    v.pipe(
      v.literal(true),
      v.description('У текущего вопроса есть предыдущий на маршруте'),
    ),
  ),
});

export type RespondentQuestion = v.InferOutput<typeof RespondentQuestionSchema>;

/** Анкета глазами респондента: приглашение, текущий вопрос или завершение. */
export const RespondentViewSchema = v.object({
  questionnaireId: v.pipe(
    F.uuid('анкеты'),
    v.description('Идентификатор анкеты'),
  ),
  kind: v.pipe(
    v.picklist(['standard', 'likert']),
    v.description('Вид анкеты: обычная или likert'),
  ),
  status: v.pipe(QuestionnaireStatus, v.description('Статус анкеты')),
  inviteText: v.optional(
    v.pipe(v.string(), v.description('Текст приглашения к анкете')),
  ),
  whyText: v.optional(
    v.pipe(v.string(), v.description('Зачем анкета — пояснение респонденту')),
  ),
  completionText: v.optional(
    v.pipe(
      v.string(),
      v.description('Текст после завершения; только у завершённой анкеты'),
    ),
  ),
  question: v.optional(
    v.pipe(
      RespondentQuestionSchema,
      v.description('Текущий вопрос; только у анкеты в работе'),
    ),
  ),
});

export type RespondentView = v.InferOutput<typeof RespondentViewSchema>;

// ── Ответы для чтения (answered, getCourseAnswers) ──

/** Ответ на вопрос подписями — для чтения ответов целиком. */
export const AnsweredQuestionVo = v.object({
  question: v.pipe(v.string(), v.description('Текст вопроса')),
  choices: v.pipe(
    v.array(v.string()),
    v.description(
      'Подписи выбранных вариантов в порядке выбора; у текстового вопроса пусто',
    ),
  ),
  text: v.optional(
    v.pipe(
      v.string(),
      v.description(
        'Уточнение «Другое» к выбору или ответ на текстовый вопрос',
      ),
    ),
  ),
});

export type AnsweredQuestionVo = v.InferOutput<typeof AnsweredQuestionVo>;

/** Ответы завершённой анкеты курса: анкета, курс, момент завершения, ответы. */
export const CourseAnswersView = v.object({
  questionnaireId: F.uuid('анкеты'),
  courseId: F.uuid('курса анкеты'),
  completedAt: F.timestamp('завершения анкеты'),
  answers: v.pipe(
    v.array(AnsweredQuestionVo),
    v.description('Ответы по вопросам маршрута в порядке пула'),
  ),
});

export type CourseAnswersView = v.InferOutput<typeof CourseAnswersView>;
