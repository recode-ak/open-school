import type { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { F, type OutputOf } from 'dmg-core';
import * as v from 'valibot';

type Spoken = OutputOf<typeof ListPersonAnswersUcDef>['items'][number];

/** Сказанное о человеке в закрытом круге: что из него нужно анкете курса. */
export type SpokenAnswer = Pick<
  Spoken,
  'askedId' | 'occasion' | 'self' | 'said' | 'finishedAt' | 'erasedAt'
>;

/** Ответ на вопрос подписями — для чтения анкеты целиком. */
export const AnsweredQuestionVo = v.object({
  question: F.string('Вопрос'),
  choices: v.pipe(
    v.array(v.string()),
    v.description(
      'Подписи выбранного, по порядку вариантов; отвечали словами — пусто',
    ),
  ),
  text: v.pipe(
    v.optional(v.string()),
    v.description('Уточнение к выбору или ответ словами; нет — не писал'),
  ),
});

export type AnsweredQuestionVo = v.InferOutput<typeof AnsweredQuestionVo>;

/** Законченная анкета курса. */
export const CourseAnswersView = v.object({
  questionnaireId: F.uuid('анкеты'),
  courseId: F.uuid('курса анкеты'),
  completedAt: F.timestamp('«Готово»'),
  answers: v.pipe(
    v.array(AnsweredQuestionVo),
    v.description('Ответы в порядке вопросов; человек их стёр — пусто'),
  ),
  erasedAt: v.pipe(
    v.optional(F.timestamp('стирания')),
    v.description('Когда человек стёр ответы; нет — не стирал'),
  ),
});

export type CourseAnswersView = v.InferOutput<typeof CourseAnswersView>;
