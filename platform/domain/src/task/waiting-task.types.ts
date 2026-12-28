import type { Timestamp } from 'dmg-core';

/**
 * Строка задачи из polis — то, что школе в ней нужно. Годятся ответы
 * `listPersonTasks` (без людей), `listAppTasks` и `getTask`.
 */
export type PolisTask = {
  readonly taskId: string;
  /** Нет — поручение человека, не дело школы. */
  readonly app?: PolisAppTask | undefined;
  readonly people?: readonly PolisTaskPerson[] | undefined;
};

export type PolisAppTask = {
  readonly name: string;
  readonly kind: string;
  readonly key: string;
  readonly refs: Readonly<Record<string, string>>;
  readonly since: Timestamp;
  readonly expiresAt?: Timestamp | undefined;
};

export type PolisTaskPerson = {
  readonly person: { readonly personId: string };
  readonly declinedAt?: Timestamp | undefined;
};
