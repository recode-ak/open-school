import type { GetCompletionHoldsUcDef } from '@o-scl/domain/stream/contract';
import type { OutputOf } from 'dmg-core';

/** Чьих отзывов ждут и до какого дня — форма ответа `getCompletionHolds`. */
export type AwaitedReviews = NonNullable<
  OutputOf<typeof GetCompletionHoldsUcDef>['reviews']
>;

/** Кем названы люди в причине. */
export type AwaitedPeople = {
  readonly names: ReadonlyMap<string, string>;
  /** Кто смотрит: он сам — «ты». */
  readonly viewerId?: string | undefined;
};
