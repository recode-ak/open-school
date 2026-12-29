import type { Timestamp } from 'dmg-core';

/** Задача полиса из ответа `listTasks` — что в ней читает школа. */
export type PolisTask = {
  readonly text: string;
  /** Нет — открыта. */
  readonly closed?: { readonly at: Timestamp } | undefined;
  /** Нет — задача человека. */
  readonly app?:
    | {
        readonly name: string;
        readonly kind: string;
        readonly key: string;
        readonly expiresAt?: Timestamp | undefined;
      }
    | undefined;
  readonly people?:
    | readonly {
        readonly person: { readonly personId: string };
        readonly declinedAt?: Timestamp | undefined;
      }[]
    | undefined;
};

/** Отзывы, которые держат поток: кого ждут и до какого мига. */
export type AwaitedReviews = {
  readonly personIds: readonly string[];
  /** Позже ждать не будут; нет — срок есть не у каждого. */
  readonly until?: Timestamp;
};
