import type { AppTaskSync } from '@o-scl/domain/projects/contract';
import { testUuid } from 'dmg-core/testing';
import { MOVED_KINDS } from './kinds.const';
import type { OldTask, SeenTask } from './tasks-move.types';

export const POLIS = testUuid('polis:поток');
export const MENTOR = testUuid('person:ментор');
export const ANNA = testUuid('person:анна');
export const DAY = 24 * 60 * 60_000;
export const NOW = Date.parse('2026-12-29T06:00:00Z');

export type Item = AppTaskSync['items'][number];

/** Строка сверки: дело `key` ментора в полисе потока. */
export const item = (key: string, over: Partial<Item> = {}): Item => ({
  key,
  text: `Дело ${key}`,
  refs: { streamId: key },
  personIds: [MENTOR],
  polisId: POLIS,
  since: NOW - DAY,
  ...over,
});

/** Полный набор сверок: названные виды — с делами, остальные пусты. */
export const listsOf = (
  items: Readonly<Record<string, Item[]>> = {},
): AppTaskSync[] =>
  MOVED_KINDS.map((kind) => ({ kind, items: items[kind] ?? [] }));

/** То же дело, каким его отдаёт polis. */
export const seenAs = (
  kind: string,
  it: Item,
  declined: readonly string[] = [],
): SeenTask => {
  const { key, refs, since = 0, expiresAt, text, polisId, due, goalId } = it;
  return {
    taskId: testUuid(`task:${kind} ${key}`),
    polis: { polisId, name: 'Полис' },
    text,
    ...(goalId !== undefined && {
      goal: { projectId: goalId, name: 'Цель' },
    }),
    ...(due !== undefined && { due }),
    app: {
      ...{ name: 'open-school', kind, key, refs, since },
      ...(expiresAt !== undefined && { expiresAt }),
    },
    people: it.personIds.map((personId) => ({
      person: { personId, name: 'Имя' },
      ...(declined.includes(personId) && { declinedAt: NOW }),
    })),
  } as SeenTask;
};

/** Прежняя запись: дело `key` ментора ждёт сутки. */
export const oldTask = (
  kind: string,
  key: string,
  over: Partial<OldTask> = {},
): OldTask => ({
  uuid: testUuid(`old:${kind} ${key} ${over.executorId ?? MENTOR}`),
  createdAt: NOW - DAY,
  updatedAt: NOW - DAY,
  version: 0,
  kind,
  key,
  refs: { streamId: key },
  executorId: MENTOR,
  status: 'open',
  ...over,
});
