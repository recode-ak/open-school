import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { MyTasksDqs } from './my-tasks.dqs';
import { WaitingTask } from './waiting-task';

// Задачи человека по одной: давние первыми, страница за краем — последняя, задач
// нет — страница 0 без задачи, задачи с вышедшим сроком не в счёт.

const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = Date.UTC(2026, 11, 9, 9);
const KIND = 'stream.groupJoinRequest';
const OTHER_KIND = 'stream.groupOutsider';

const tasks = (
  ...rows: { id: number; since: number; kind?: string; expiresAt?: number }[]
) =>
  WaitingTask.own(
    rows.map(({ id, since, kind = KIND, expiresAt }) => ({
      taskId: testUuid(id),
      app: {
        name: 'open-school',
        kind,
        key: `case-${id}`,
        refs: {},
        since,
        expiresAt,
      },
    })),
    [KIND, OTHER_KIND],
  );

describe('MyTasksDqs', () => {
  it('давние первыми; страница за краем — последняя', () => {
    const dqs = new MyTasksDqs(
      tasks({ id: 1, since: T1 }, { id: 2, since: T0 }),
      T1,
    );

    expect([0, 1].map((p) => dqs.page(p).task?.taskId)).toEqual([
      testUuid(2),
      testUuid(1),
    ]);
    expect(dqs.page(7)).toMatchObject({ total: 2, page: 1 });
    expect(dqs.page(7).task?.taskId).toBe(testUuid(1));
  });

  it('задач нет — total 0, page 0 без задачи', () => {
    expect(new MyTasksDqs([], T1).page(3)).toEqual({ total: 0, page: 0 });
  });

  it('срок вышел, а сверка ещё не закрыла — задачи нет и в числе её нет', () => {
    const dqs = new MyTasksDqs(
      tasks({ id: 1, since: T0, expiresAt: T1 }, { id: 2, since: T1 }),
      T1,
    );

    expect(dqs.page(0)).toMatchObject({ total: 1, page: 0 });
    expect(dqs.pageOf(KIND, 'case-1')).toBeUndefined();
  });
});

describe('MyTasksDqs.pageOf', () => {
  const dqs = new MyTasksDqs(
    tasks(
      { id: 1, since: T1 },
      { id: 2, since: T0 },
      { id: 3, since: T1, kind: OTHER_KIND },
    ),
    T1,
  );

  it('задача вида и ключа — её номер', () => {
    expect(dqs.pageOf(KIND, 'case-1')).toBe(1);
    expect(dqs.pageOf(KIND, 'case-2')).toBe(0);
  });

  it.each([
    ['неизвестный ключ', 'case-9'],
    ['ключ есть у другого вида', 'case-3'],
  ])('%s — undefined', (_, key) => {
    expect(dqs.pageOf(KIND, key)).toBeUndefined();
  });
});
