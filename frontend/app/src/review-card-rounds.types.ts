import type { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import type { ReadPort } from 'dmg-ui';

/** Порт чтения кругов: подходит экрану, у которого `listRounds` в `reads`. */
export type ReviewRoundsRead = ReadPort<{
  readonly reads: readonly [typeof ListRoundsUcDef];
}>;

/** Есть ли отзывы — в данных экрана; `reviewsSilent` — узнать не удалось. */
export type ReviewsPresence = {
  readonly hasReviews: boolean;
  readonly reviewsSilent?: true;
};
