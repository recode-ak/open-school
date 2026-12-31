import type {
  GetRoundUcDef,
  ListPersonAnswersUcDef,
} from '@o-scl/domain/questionnaires/contract';
import type { OutputOf, Timestamp } from 'dmg-core';

/** Сказанное одним человеком о другом — запись `listPersonAnswers`. */
export type SaidRecord = Pick<
  OutputOf<typeof ListPersonAnswersUcDef>['items'][number],
  'said' | 'finishedAt' | 'erasedAt'
>;

/** Ответ одного спрошенного в закрытом круге — строка `getRound`. */
export type RoundAnswer = Pick<
  NonNullable<OutputOf<typeof GetRoundUcDef>['answers']>[number],
  'said' | 'previous' | 'finishedAt' | 'erasedAt'
>;

/** Слова отзыва; `at` — их день, если он не «Готово». */
export type Words = {
  readonly text: string;
  readonly at?: Timestamp | undefined;
};

/** Слова, которые больше не стоят: до какого дня; `erased` — polis снял весь ответ. */
export type GoneWords = Words & {
  readonly until: Timestamp;
  readonly erased?: true | undefined;
};

/** Прежний текст отзыва и что с ним стало: снят или исправлен. */
export type PastReview = {
  readonly text: string;
  readonly until: Timestamp;
  readonly isTakenBack: boolean;
};
