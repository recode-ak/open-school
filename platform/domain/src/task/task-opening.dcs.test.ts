import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { TaskAr } from './task/task.ar';
import { TaskOpeningDcs } from './task-opening.dcs';
import type { TaskOpening, TaskOpeningRequest } from './task-opening.types';

// Открытие задачи исполнителям: у кого открытой задачи нет — новая, у кого
// есть — обновлены `refs`, момент открытия прежний (Р-1). Вход — открытые
// задачи этого вида и ключа (выборка UC), id новых задач — фабрика вызывающего.

const KIND = 'stream.groupJoinRequest';
const KEY = 'participant-1';
const A = testUuid(1);
const B = testUuid(2);
const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = Date.UTC(2026, 11, 9, 9);
const REFS = { participantId: KEY, userId: 'user-2' };

const request = (executorIds: string[]): TaskOpeningRequest => ({
  kind: KIND,
  key: KEY,
  refs: REFS,
  executorIds,
});

/** Фабрика id новых задач: по порядку вызова. */
function ids() {
  let n = 100;
  return () => testUuid(++n);
}

const openFor = (executorId: string) =>
  expectOk(
    TaskAr.create(
      {
        uuid: crypto.randomUUID(),
        kind: KIND,
        key: KEY,
        refs: { participantId: KEY, userId: 'user-1' },
        executorId,
        announce: false,
      },
      T0,
    ),
  );

describe('TaskOpeningDcs', () => {
  it('открытых нет — по новой задаче на каждого исполнителя', () => {
    const res = expectOk(
      new TaskOpeningDcs([]).apply(request([A, B]), ids(), T1),
    );

    expect(res.refreshed).toEqual([]);
    expect(res.opened.map((t) => t.snapshot())).toEqual([
      expect.objectContaining({
        uuid: testUuid(101),
        executorId: A,
        kind: KIND,
        key: KEY,
        refs: REFS,
        status: 'open',
        createdAt: T1,
      }),
      expect.objectContaining({
        uuid: testUuid(102),
        executorId: B,
        kind: KIND,
        key: KEY,
        refs: REFS,
        status: 'open',
        createdAt: T1,
      }),
    ]);
  });

  it('у исполнителя открытая есть — обновлена, новой нет; другому — новая', () => {
    const existing = openFor(A);

    const res = expectOk(
      new TaskOpeningDcs([existing]).apply(request([A, B]), ids(), T1),
    );

    expect(res.refreshed).toEqual([existing]);
    expect(existing.snapshot()).toMatchObject({ refs: REFS, createdAt: T0 });
    expect(res.opened.map((t) => t.executorId)).toEqual([B]);
  });

  it('у исполнителя открытая с теми же refs — refreshed пуст, новой нет', () => {
    const existing = expectOk(
      TaskAr.create(
        {
          uuid: crypto.randomUUID(),
          kind: KIND,
          key: KEY,
          refs: REFS,
          executorId: A,
          announce: false,
        },
        T0,
      ),
    );
    const before = existing.snapshot();

    const res = expectOk(
      new TaskOpeningDcs([existing]).apply(request([A]), ids(), T1),
    );

    expect(res).toEqual({ opened: [], refreshed: [] });
    expect(existing.snapshot()).toEqual(before);
  });

  it.each([
    ['в прошлом — момент задачи', T0, T0],
    ['в будущем — момент вызова', T1 + 1000, T1],
    ['не задан — момент вызова', undefined, T1],
  ])('since %s', (_, since, createdAt) => {
    const res = expectOk(
      new TaskOpeningDcs([]).apply({ ...request([A]), since }, ids(), T1),
    );

    expect(res.opened.map((t) => t.snapshot().createdAt)).toEqual([createdAt]);
  });

  it('срок задачи — у новой задачи; у открытой — обновлён', () => {
    const existing = openFor(A);
    const expiresAt = T1 + 7 * 24 * 60 * 60 * 1000;

    const res = expectOk(
      new TaskOpeningDcs([existing]).apply(
        { ...request([A, B]), expiresAt },
        ids(),
        T1,
      ),
    );

    expect(res.opened.map((t) => t.snapshot().expiresAt)).toEqual([expiresAt]);
    expect(res.refreshed).toEqual([existing]);
    expect(existing.snapshot().expiresAt).toBe(expiresAt);
  });

  it('исполнитель повторён во входе — одна задача', () => {
    const res = expectOk(
      new TaskOpeningDcs([]).apply(request([A, A]), ids(), T1),
    );

    expect(res.opened.map((t) => t.executorId)).toEqual([A]);
  });

  it('исполнителей нет — ничего', () => {
    const res = expectOk(new TaskOpeningDcs([]).apply(request([]), ids(), T1));

    expect(res).toEqual({ opened: [], refreshed: [] });
  });
});

/** Исполнители, которым ушло событие «задача открыта», по задачам итога. */
const announced = (res: TaskOpening) =>
  [...res.opened, ...res.refreshed].flatMap((t) =>
    t.pullEvents().map((e) => [e.name, e.payload.executorId]),
  );

describe('TaskOpeningDcs — событие «задача открыта»', () => {
  it('новому исполнителю — задача с событием', () => {
    const res = expectOk(new TaskOpeningDcs([]).apply(request([A]), ids(), T1));

    expect(announced(res)).toEqual([['task.task.opened', A]]);
  });

  it('два новых — два события', () => {
    const res = expectOk(
      new TaskOpeningDcs([]).apply(request([A, B]), ids(), T1),
    );

    expect(announced(res)).toEqual([
      ['task.task.opened', A],
      ['task.task.opened', B],
    ]);
  });

  it('у одного уже открыта (refs новые) — событие только у второго', () => {
    const res = expectOk(
      new TaskOpeningDcs([openFor(A)]).apply(request([A, B]), ids(), T1),
    );

    expect(res.refreshed).toHaveLength(1);
    expect(announced(res)).toEqual([['task.task.opened', B]]);
  });

  it('открыта с теми же refs — без события', () => {
    const same = expectOk(
      TaskAr.create(
        {
          uuid: crypto.randomUUID(),
          kind: KIND,
          key: KEY,
          refs: REFS,
          executorId: A,
          announce: false,
        },
        T0,
      ),
    );

    const res = expectOk(
      new TaskOpeningDcs([same]).apply(request([A]), ids(), T1),
    );

    expect(announced(res)).toEqual([]);
    expect(same.pullEvents()).toEqual([]);
  });

  it('исполнитель повторён во входе — одно событие', () => {
    const res = expectOk(
      new TaskOpeningDcs([]).apply(request([A, A]), ids(), T1),
    );

    expect(announced(res)).toEqual([['task.task.opened', A]]);
  });

  it('тихо (quiet) — новые задачи без событий', () => {
    const res = expectOk(
      new TaskOpeningDcs([]).apply(
        { ...request([A, B]), quiet: true },
        ids(),
        T1,
      ),
    );

    expect(res.opened).toHaveLength(2);
    expect(announced(res)).toEqual([]);
  });
});
