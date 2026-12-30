import type {
  GetMyAnswerUcDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import type { InputOf, OutputOf } from 'dmg-core';

/** Анкета, какой её видит спрошенный. */
export type MyAnswer = OutputOf<typeof GetMyAnswerUcDef>;

/** Ход ответа: его отдают и чтение, и каждая запись. */
export type AnswerCourse = OutputOf<typeof SaveAnswerUcDef>;

/** Ответ на вопрос целиком — то, что записывают. */
export type Said = NonNullable<InputOf<typeof SaveAnswerUcDef>['said']>;

/** Вопрос на пути анкеты. */
export type QuestionStep = Omit<
  AnswerCourse['steps'][number],
  'part' | 'personId' | 'question'
> & { readonly code: string };
