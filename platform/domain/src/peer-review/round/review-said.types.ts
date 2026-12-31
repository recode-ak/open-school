import type {
  GetRoundUcDef,
  ListPersonAnswersUcDef,
} from '@o-scl/domain/questionnaires/contract';
import type { OutputOf, Timestamp } from 'dmg-core';

/** Сказанное одним человеком о другом — запись `listPersonAnswers`. */
export type SaidRecord = Pick<
  OutputOf<typeof ListPersonAnswersUcDef>['items'][number],
  'said' | 'finishedAt' | 'occasion' | 'personal'
>;

/** Ответ одного спрошенного в закрытом круге — строка `getRound`. */
export type RoundAnswer = Pick<
  NonNullable<OutputOf<typeof GetRoundUcDef>['answers']>[number],
  'said' | 'previous' | 'finishedAt'
>;

/** Слова отзыва; `at` — их день, если он не «Готово». */
export type Words = {
  readonly text: string;
  readonly at?: Timestamp | undefined;
};
