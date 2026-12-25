import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { TaskAr } from './task.ar';
import type { TaskState } from './task.state';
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

    expect(expectOk(task.refresh(refs, undefined, T1))).toBe('refreshed');

    expect(task.snapshot()).toMatchObject({ refs, createdAt: T0 });
  });

  it('открытая, те же refs — unchanged, снимок не изменился (ни версия, ни updatedAt)', () => {
    const task = opened();
    const before = task.snapshot();

    expect(expectOk(task.refresh({ ...openInput.refs }, undefined, T1))).toBe(
      'unchanged',
    );

    expect(task.snapshot()).toEqual(before);
  });

  it('закрытая — unchanged, без изменений (Р-2)', () => {
    const task = opened();
    expectOk(task.close('done', T1));
    const before = task.snapshot();

    expect(
      expectOk(task.refresh({ participantId: 'other' }, undefined, T2)),
    ).toBe('unchanged');

    expect(task.snapshot()).toEqual(before);
  });
});

describe('TaskAr.key', () => {
  it('ключ задачи у владельца', () => {
    expect(opened().key).toBe('participant-1');
  });
});

// ── Срок задачи и напоминания ──

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const SECOND = 1000;
const NOW = Date.UTC(2026, 11, 19, 4);

/** Задача из хранилища: открыта в `createdAt`, поля срока и напоминания — по случаю. */
const stored = (more: Partial<TaskState> = {}) =>
  TaskAr.restore({
    ...opened().snapshot(),
    createdAt: NOW - 10 * DAY,
    updatedAt: NOW - 10 * DAY,
    ...more,
  });

describe('TaskAr.create — срок задачи', () => {
  it('срок во входе — в записи задачи', () => {
    const task = expectOk(
      TaskAr.create({ ...openInput, expiresAt: T0 + 7 * DAY }, T0),
    );

    expect(task.snapshot().expiresAt).toBe(T0 + 7 * DAY);
  });
});

describe('TaskAr.refresh — срок задачи', () => {
  it('те же refs, новый срок — refreshed, срок обновлён, момент открытия прежний', () => {
    const task = opened();

    expect(expectOk(task.refresh(openInput.refs, T0 + 7 * DAY, T1))).toBe(
      'refreshed',
    );

    expect(task.snapshot()).toMatchObject({
      expiresAt: T0 + 7 * DAY,
      createdAt: T0,
    });
  });

  it('те же refs и тот же срок — unchanged, снимок не изменился', () => {
    const task = expectOk(
      TaskAr.create({ ...openInput, expiresAt: T0 + 7 * DAY }, T0),
    );
    const before = task.snapshot();

    expect(
      expectOk(task.refresh({ ...openInput.refs }, T0 + 7 * DAY, T1)),
    ).toBe('unchanged');

    expect(task.snapshot()).toEqual(before);
  });
});

describe('TaskAr.isExpired', () => {
  it.each([
    ['срока нет', undefined, false],
    ['срок через час', NOW + HOUR, false],
    ['срок — ровно сейчас (граница включительно)', NOW, true],
    ['срок час назад', NOW - HOUR, true],
  ])('%s', (_, expiresAt, expired) => {
    expect(stored({ expiresAt }).isExpired(NOW)).toBe(expired);
  });
});

describe('TaskAr.expire', () => {
  it('открытая истёкшая — закрыта исходом expired в момент прогона, событие expired с конвертом задачи', () => {
    const task = stored({ expiresAt: NOW - HOUR });

    expect(expectOk(task.expire(NOW))).toBe('expired');

    expect(task.snapshot()).toMatchObject({
      status: 'closed',
      outcome: 'expired',
      closedAt: NOW,
    });
    expect(task.pullEvents()).toEqual([
      {
        name: 'task.task.expired',
        payload: {
          kind: 'stream.groupJoinRequest',
          key: 'participant-1',
          refs: { participantId: 'participant-1', userId: 'user-1' },
          executorId: EXECUTOR,
        },
      },
    ]);
  });

  it.each([
    ['срок не наступил', { expiresAt: NOW + HOUR }],
    ['срока нет', {}],
    [
      'уже закрыта',
      {
        expiresAt: NOW - HOUR,
        status: 'closed',
        outcome: 'done',
        closedAt: NOW - DAY,
      },
    ],
  ] as const)('%s — unchanged, снимок не изменился, событий нет', (_, more) => {
    const task = stored(more);
    const before = task.snapshot();

    expect(expectOk(task.expire(NOW))).toBe('unchanged');

    expect(task.snapshot()).toEqual(before);
    expect(task.pullEvents()).toEqual([]);
  });
});

describe('TaskAr.reminderDue', () => {
  it.each([
    {
      case: 'открыто 2 сут 22 ч, не напоминали',
      more: { createdAt: NOW - 3 * DAY + 2 * HOUR },
      due: 'none',
    },
    {
      case: 'открыто 3 сут без секунды — прогон чуть раньше (запас), не напоминали',
      more: { createdAt: NOW - 3 * DAY + SECOND },
      due: 'regular',
    },
    {
      case: 'открыто 3 сут, не напоминали',
      more: { createdAt: NOW - 3 * DAY },
      due: 'regular',
    },
    {
      case: 'давняя задача сверки (128 сут), не напоминали (В3-A)',
      more: { createdAt: NOW - 128 * DAY },
      due: 'regular',
    },
    {
      case: 'напоминали 6 сут назад',
      more: { remindedAt: NOW - 6 * DAY },
      due: 'none',
    },
    {
      case: 'напоминали 7 сут назад',
      more: { remindedAt: NOW - 7 * DAY },
      due: 'regular',
    },
    {
      case: 'напоминали 7 сут без секунды назад — прогон чуть раньше (запас)',
      more: { remindedAt: NOW - 7 * DAY + SECOND },
      due: 'regular',
    },
    {
      case: 'без срока: открыто ровно 3 сут без часа назад (край запаса)',
      more: { createdAt: NOW - 3 * DAY + HOUR },
      due: 'regular',
    },
    {
      case: 'закрытое давнее',
      more: { status: 'closed', outcome: 'done', closedAt: NOW - DAY },
      due: 'none',
    },
    {
      case: 'со сроком: до конца 3 сут',
      more: { expiresAt: NOW + 3 * DAY },
      due: 'none',
    },
    {
      case: 'со сроком: до конца 2 сут 1 ч (счёт дней — вверх, 3 дн.)',
      more: { expiresAt: NOW + 2 * DAY + HOUR },
      due: 'none',
    },
    {
      case: 'со сроком: до конца 2 сут',
      more: { expiresAt: NOW + 2 * DAY },
      due: 'deadline',
    },
    {
      case: 'со сроком: до конца 1 сут',
      more: { expiresAt: NOW + DAY },
      due: 'deadline',
    },
    {
      case: 'со сроком: до конца час',
      more: { expiresAt: NOW + HOUR },
      due: 'deadline',
    },
    {
      case: 'со сроком: до конца 2 сут, уже напоминали',
      more: { expiresAt: NOW + 2 * DAY, remindedAt: NOW - 8 * DAY },
      due: 'none',
    },
    { case: 'со сроком: истекло', more: { expiresAt: NOW }, due: 'none' },
  ] as const)('$case — $due', ({ more, due }) => {
    expect(stored(more).reminderDue(NOW)).toBe(due);
  });
});

describe('TaskAr — вопросы сводки', () => {
  it('isReminded: не напоминали — нет, напоминали — да', () => {
    expect(stored().isReminded()).toBe(false);
    expect(stored({ remindedAt: NOW - 9 * DAY }).isReminded()).toBe(true);
  });

  it('isRemindedAfter: строго позже момента; не напоминали — нет', () => {
    const task = stored({ remindedAt: NOW - DAY });

    expect(task.isRemindedAfter(NOW - DAY - 1)).toBe(true);
    expect(task.isRemindedAfter(NOW - DAY)).toBe(false);
    expect(stored().isRemindedAfter(NOW - 30 * DAY)).toBe(false);
  });

  it('isSameCase: тот же вид и ключ, исполнитель не важен', () => {
    const task = stored();

    expect(
      task.isSameCase(
        stored({ executorId: '1e2d3c4b-5a69-4788-9a0b-c1d2e3f4a5b6' }),
      ),
    ).toBe(true);
    expect(task.isSameCase(stored({ key: 'participant-2' }))).toBe(false);
    expect(task.isSameCase(stored({ kind: 'stream.outcomeDue' }))).toBe(false);
  });

  it('isClosedSinceOpened: закрыта в момент открытия другой или позже; открытая — нет', () => {
    const other = stored({ createdAt: NOW - 4 * DAY });
    const closedAt = (at: number) =>
      stored({ status: 'closed', outcome: 'cancelled', closedAt: at });

    expect(closedAt(NOW - 4 * DAY).isClosedSinceOpened(other)).toBe(true);
    expect(closedAt(NOW - 3 * DAY).isClosedSinceOpened(other)).toBe(true);
    expect(closedAt(NOW - 4 * DAY - 1).isClosedSinceOpened(other)).toBe(false);
    expect(stored().isClosedSinceOpened(other)).toBe(false);
  });
});

describe('TaskAr.remind', () => {
  it.each([true, false])(
    'отметка напоминания и одно событие reminded с видом, ключом, refs, исполнителем и first = %p',
    (first) => {
      const task = stored();

      expectOk(task.remind(NOW, first));

      expect(task.snapshot().remindedAt).toBe(NOW);
      expect(task.pullEvents()).toEqual([
        {
          name: 'task.task.reminded',
          payload: {
            kind: 'stream.groupJoinRequest',
            key: 'participant-1',
            refs: { participantId: 'participant-1', userId: 'user-1' },
            executorId: EXECUTOR,
            first,
          },
        },
      ]);
    },
  );
});

describe('TaskAr.announceReminders', () => {
  it('событие remindersDue исполнителю задачи: задачи сводки и всего', () => {
    const task = stored();
    const due = { tasks: [task.view()], total: 4 };

    expectOk(task.announceReminders(due, NOW));

    expect(task.pullEvents()).toEqual([
      {
        name: 'task.task.remindersDue',
        payload: { executorId: EXECUTOR, tasks: due.tasks, total: 4 },
      },
    ]);
  });
});
