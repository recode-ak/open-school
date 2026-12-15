import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { TaskAr } from './task.ar';
import type { OpenTask } from './task.types';

const ID = '0b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f10';
const EXECUTOR = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = Date.UTC(2026, 11, 9, 9);
const T2 = Date.UTC(2026, 11, 10, 9);

const openInput: OpenTask = {
  uuid: ID,
  kind: 'stream.groupJoinRequest',
  key: 'participant-1',
  refs: { participantId: 'participant-1', userId: 'user-1' },
  executorId: EXECUTOR,
  announce: false,
};

const opened = () => expectOk(TaskAr.create(openInput, T0));

describe('TaskAr.create', () => {
  it('открытая задача с видом, ключом, refs, исполнителем и моментом открытия', () => {
    expect(opened().snapshot()).toEqual({
      uuid: ID,
      kind: 'stream.groupJoinRequest',
      key: 'participant-1',
      refs: { participantId: 'participant-1', userId: 'user-1' },
      executorId: EXECUTOR,
      status: 'open',
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it('громко (announce) — событие opened с видом, ключом, refs и исполнителем', () => {
    const task = expectOk(TaskAr.create({ ...openInput, announce: true }, T0));

    expect(task.pullEvents()).toEqual([
      {
        name: 'task.task.opened',
        payload: {
          kind: 'stream.groupJoinRequest',
          key: 'participant-1',
          refs: { participantId: 'participant-1', userId: 'user-1' },
          executorId: EXECUTOR,
        },
      },
    ]);
  });

  it('тихо (без announce) — событий нет', () => {
    expect(opened().pullEvents()).toEqual([]);
  });
});

describe('TaskAr.restore', () => {
  it('восстановленная из хранилища — событий нет', () => {
    const stored = expectOk(
      TaskAr.create({ ...openInput, announce: true }, T0),
    ).snapshot();

    expect(TaskAr.restore(stored).pullEvents()).toEqual([]);
  });
});

describe('TaskAr.close', () => {
  it('открытая → закрыта с исходом и моментом закрытия', () => {
    const task = opened();

    expectOk(task.close('done', T1));

    expect(task.snapshot()).toMatchObject({
      status: 'closed',
      outcome: 'done',
      closedAt: T1,
    });
  });

  it('закрытая — повтор без изменений и без отказа (Р-3)', () => {
    const task = opened();
    expectOk(task.close('done', T1));
    const before = task.snapshot();

    expectOk(task.close('cancelled', T2));

    expect(task.snapshot()).toEqual(before);
  });
});

describe('TaskAr.refresh', () => {
  it('открытая, другие refs — refreshed, новые refs, момент открытия прежний (Р-1)', () => {
    const task = opened();
    const refs = { participantId: 'participant-1', userId: 'user-2' };

    expect(expectOk(task.refresh(refs, T1))).toBe('refreshed');

    expect(task.snapshot()).toMatchObject({ refs, createdAt: T0 });
  });

  it('открытая, те же refs — unchanged, снимок не изменился (ни версия, ни updatedAt)', () => {
    const task = opened();
    const before = task.snapshot();

    expect(expectOk(task.refresh({ ...openInput.refs }, T1))).toBe('unchanged');

    expect(task.snapshot()).toEqual(before);
  });

  it('закрытая — unchanged, без изменений (Р-2)', () => {
    const task = opened();
    expectOk(task.close('done', T1));
    const before = task.snapshot();

    expect(expectOk(task.refresh({ participantId: 'other' }, T2))).toBe(
      'unchanged',
    );

    expect(task.snapshot()).toEqual(before);
  });
});

describe('TaskAr.key', () => {
  it('ключ дела у владельца', () => {
    expect(opened().key).toBe('participant-1');
  });
});
