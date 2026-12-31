import type {
  GetMyAnswerUcDef,
  GetRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import type { ReadPort } from 'dmg-ui';

/** Порт чтения своего ответа и круга. */
export type SentReviewRead = ReadPort<{
  readonly reads: readonly [typeof GetMyAnswerUcDef, typeof GetRoundUcDef];
}>;

/** Адрес отзыва: чей ответ и о ком. */
export type SentReviewAt = {
  readonly campaignId: string;
  readonly recipientId: string;
};

/** Отправленного отзыва нет: «Готово» не нажато; окна или человека в нём нет. */
export type SentReviewRefusal = 'notSent' | 'missing';
