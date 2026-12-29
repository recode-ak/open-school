import { beforeEach, describe, expect, it } from 'bun:test';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import { CoreErrors } from 'dmg-core';
import {
  BORIS_SHOP,
  CALLS,
  PolisGoalsFake,
  type Trouble,
} from './study-past.test-kit';
import { StudyPastWriter } from './writer';

// Записанное не исправить: повтор после любого обрыва обязан сойтись, а отказ
// — остановить на месте.

let polis: PolisGoalsFake;
let waits: number;
const write = (troubles: Record<number, Trouble> = {}) => {
  polis.troubles = troubles;
  polis.calls.length = 0;
  waits = 0;
  return new StudyPastWriter(polis.call, async () => {
    waits += 1;
  }).write(CALLS);
};

beforeEach(() => {
  polis = new PolisGoalsFake();
});

describe('StudyPastWriter', () => {
  it('пишет по порядку, повтор ничего не добавляет', async () => {
    expect(await write()).toEqual({ kind: 'done', written: 7, already: 0 });
    const written = structuredClone([polis.goals, polis.tasks]);

    expect(await write()).toEqual({ kind: 'done', written: 0, already: 7 });
    expect([polis.goals, polis.tasks]).toEqual(written);
  });

  it.each(CALLS.map((_, i) => i + 1))(
    'ответ вызова %d потерян — повтор доводит, второго нет',
    async (n) => {
      expect((await write({ [n]: 'lost' })).kind).toBe('done');
      expect(waits).toBe(1);
      expect(polis.goals).toHaveLength(5);
      expect(polis.tasks).toHaveLength(4);
    },
  );

  it('polis молчит — три попытки и стоп, повтор с начала сходится', async () => {
    const silent = { 4: 'silent', 5: 'silent', 6: 'silent' } as const;
    expect(await write(silent)).toMatchObject({
      kind: 'silent',
      written: 3,
      at: 4,
      code: 'SERVICE_UNAVAILABLE',
    });
    expect(waits).toBe(2);
    expect(polis.calls).toHaveLength(6);
    expect((await write()).kind).toBe('done');
    expect(polis.goals).toHaveLength(5);
  });

  it('отказ — стоп без повторов', async () => {
    const refused = await write({
      2: ProjectErrors.CLOSED.make({ state: 'stopped' }),
    });
    expect(refused).toMatchObject({
      kind: 'refused',
      written: 1,
      at: 2,
      code: 'PROJECT_CLOSED',
    });
    expect(polis.calls).toHaveLength(2);
  });

  it('внутренняя ошибка polis — стоп без повторов: цель могла лечь без истории', async () => {
    const broken = await write({ 2: CoreErrors.SERVER_INTERNAL.make() });
    expect(broken).toMatchObject({
      kind: 'broken',
      written: 1,
      at: 2,
      code: 'SERVER_INTERNAL',
    });
    expect(polis.calls).toHaveLength(2);
    expect(waits).toBe(0);
  });

  it('цель уже не в работе, а сдана — отказ', async () => {
    await write();
    const shop = polis.goals.find((it) => it.projectId === BORIS_SHOP);
    Object.assign(shop ?? {}, { step: 'submitted' });
    expect(await write()).toMatchObject({
      kind: 'refused',
      at: 6,
      code: 'PROJECT_GOAL_WRONG_STATE',
    });
  });

  it('id цели занят не там — отказ, а не «уже записано»', async () => {
    polis.goals.push({
      projectId: BORIS_SHOP,
      polisId: 'другой',
      goalId: 'другая',
      name: '',
      result: '',
      managerId: '',
      day: '2026-06-01',
    });
    expect(await write()).toMatchObject({
      kind: 'refused',
      at: 5,
      code: 'PROJECT_ID_TAKEN',
    });
  });
});
