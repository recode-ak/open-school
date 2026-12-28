import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { MyTasksDqs } from './my-tasks.dqs';
import { TaskAr } from './task/task.ar';

// Открытые задачи человека по одной: давние первыми (равный момент — по uuid), страница
// за краем — последняя, задач нет — страница 0 без задачи. Вход — открытые
// задачи исполнителя в порядке выборки, порядок — правило домена (D-87).

const EXECUTOR = testUuid(50);
const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = Date.UTC(2026, 11, 9, 9);

const KIND = 'stream.groupJoinRequest';

const task = (uuid: string, at: number, kind = KIND) =>
  expectOk(
    TaskAr.create(
      {
        uuid,
        kind,
        key: uuid,
        refs: {},
        executorId: EXECUTOR,
        announce: false,
      },
      at,
    ),
  );

describe('MyTasksDqs', () => {
  it('давние первыми, при равном моменте — по uuid', () => {
    const late = task(testUuid(1), T1);
    const earlyB = task(testUuid(3), T0);
    const earlyA = task(testUuid(2), T0);
    const dqs = new MyTasksDqs([late, earlyB, earlyA], T1);

    expect([0, 1, 2].map((p) => dqs.page(p).task?.uuid)).toEqual([
      testUuid(2),
      testUuid(3),
      testUuid(1),
    ]);
    expect(dqs.page(1)).toMatchObject({ total: 3, page: 1 });
  });

  it('страница за краем — последняя', () => {
    const dqs = new MyTasksDqs(
      [task(testUuid(1), T0), task(testUuid(2), T1)],
      T1,
    );

    expect(dqs.page(7)).toEqual({ total: 2, page: 1, task: dqs.page(1).task });
    expect(dqs.page(7).task?.uuid).toBe(testUuid(2));
  });

  it('задач нет — total 0, page 0 без задачи', () => {
    expect(new MyTasksDqs([], T1).page(3)).toEqual({ total: 0, page: 0 });
  });
});

describe('MyTasksDqs.pageOf', () => {
  const dqs = new MyTasksDqs(
    [
      task(testUuid(1), T1),
      task(testUuid(2), T0),
      task(testUuid(3), T1, 'stream.groupOutsider'),
    ],
    T1,
  );

  it('задача вида и ключа — её номер «давние первыми»', () => {
    expect(dqs.pageOf(KIND, testUuid(1))).toBe(1);
    expect(dqs.pageOf(KIND, testUuid(2))).toBe(0);
  });

  it.each([
    { case: 'неизвестный ключ', kind: KIND, key: testUuid(9) },
    { case: 'ключ есть у другого вида', kind: KIND, key: testUuid(3) },
  ])('$case — undefined', ({ kind, key }) => {
    expect(dqs.pageOf(kind, key)).toBeUndefined();
  });
});
