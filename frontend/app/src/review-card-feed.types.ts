import type { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import type { DomainError, Result } from 'dmg-core';
import type { ReadPort } from 'dmg-ui';
import type { PersonAnswer } from './review-card-answer.types';

/** Порт чтения отзывов: подходит экрану, у которого `listPersonAnswers` в `reads`. */
export type ReviewAnswersRead = ReadPort<{
  readonly reads: readonly [typeof ListPersonAnswersUcDef];
}>;

/** О ком отзывы, в полисах каких потоков и кем человек приходится автору. */
export type ReviewsAbout = {
  readonly personIds: readonly string[];
  readonly polisIds: readonly string[];
  readonly asCodes: readonly ('mentor' | 'student' | 'classmate')[];
};

/** Показанный отзыв: отзывов нет — записи нет. */
export type ShownAnswer = {
  readonly answer?: PersonAnswer;
  /** Фактический номер, с нуля. */
  readonly index: number;
  readonly total: number;
};

/** Прочитанная страница polis: что стоит и сколько снято мимо школы. */
export type ReviewsPage = Result<
  {
    readonly standing: readonly PersonAnswer[];
    readonly gone: number;
    /** Сколько записей у polis, со снятыми. */
    readonly total: number;
    /** Откуда читать дальше; нет — это конец. */
    readonly next: number | undefined;
  },
  DomainError
>;

/** Число отзывов, что стоят, в данных экрана; `reviewsSilent` — получить его не удалось. */
export type ReviewsCount = {
  readonly reviews: number;
  readonly reviewsSilent?: true;
};
