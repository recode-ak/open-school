import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { RoundMarkAr } from './round-mark.ar';

// Отметка о круге: о нём уже сказали. Второй раз не скажет ни повтор вести, ни
// следующая сверка.

const T0 = Date.UTC(2026, 11, 30, 9);
const ROUND = testUuid(1);
const told = (person: number) => ({
  recipientId: testUuid(person),
  authors: [{ personId: testUuid(9), relation: 'mentor' as const }],
  ...{ streamId: testUuid(7), subjectId: testUuid(8) },
  subjectOutcome: 'completed_passed' as const,
});

describe('RoundMarkAr.tell', () => {
  it('событие на каждого, о ком сказали; второй раз — ничего', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));

    expect(
      expectOk(mark.tell({ told: [told(2), told(3)], missed: [] }, T0 + 1)),
    ).toBe('told');
    expect(mark.pullEvents()).toEqual(
      [told(2), told(3)].map((payload) => ({
        name: 'peer-review.round-mark.told',
        payload: { roundId: ROUND, ...payload },
      })),
    );
    const before = mark.snapshot();
    expect(before).toMatchObject({ uuid: ROUND, toldAt: T0 + 1 });

    expect(expectOk(mark.tell({ told: [told(2)], missed: [] }, T0 + 2))).toBe(
      'unchanged',
    );
    expect(mark.snapshot()).toEqual(before);
    expect(mark.pullEvents()).toEqual([]);
  });

  it('кто не успел с «Готово» — событие и ему, той же записью', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));
    const missed = {
      ...{ askedId: testUuid(22), personId: testUuid(2), closedAt: T0 },
      ...{ streamId: testUuid(7), subjectId: testUuid(8) },
    };

    expectOk(mark.tell({ told: [told(3)], missed: [missed] }, T0 + 1));

    expect(mark.pullEvents()).toMatchObject([
      { name: 'peer-review.round-mark.told' },
      {
        name: 'peer-review.round-mark.missed',
        payload: { roundId: ROUND, ...missed },
      },
    ]);
  });

  it('никто ничего не сказал — отметка есть, событий нет', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));

    expect(expectOk(mark.tell({ told: [], missed: [] }, T0 + 1))).toBe('told');
    expect(mark.snapshot().toldAt).toBe(T0 + 1);
    expect(mark.pullEvents()).toEqual([]);
  });
});

describe('RoundMarkAr.remind', () => {
  const reminder = (person: number) => ({
    ...{ askedId: testUuid(20 + person), personId: testUuid(person) },
    ...{ progress: 'not_sent' as const, expiresAt: T0 + 9 },
    ...{ streamId: testUuid(7), subjectId: testUuid(8) },
  });

  it('событие на каждого, кто не закончил; второй раз — ничего', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));

    expect(expectOk(mark.remind([reminder(2), reminder(3)], T0 + 1))).toBe(
      'reminded',
    );
    expect(mark.pullEvents()).toEqual(
      [reminder(2), reminder(3)].map((payload) => ({
        name: 'peer-review.round-mark.lastDay',
        payload: { roundId: ROUND, ...payload },
      })),
    );
    expect(mark.snapshot()).toMatchObject({ remindedAt: T0 + 1 });

    expect(expectOk(mark.remind([reminder(2)], T0 + 2))).toBe('unchanged');
    expect(mark.pullEvents()).toEqual([]);
  });

  it('напомнили — о закрытом круге скажут всё равно', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));
    expectOk(mark.remind([reminder(2)], T0 + 1));

    expect(expectOk(mark.tell({ told: [told(2)], missed: [] }, T0 + 2))).toBe(
      'told',
    );
  });

  it('о закрытом круге уже сказали — напоминать не о чем', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));
    expectOk(mark.tell({ told: [], missed: [] }, T0 + 1));

    expect(expectOk(mark.remind([reminder(2)], T0 + 2))).toBe('unchanged');
    expect(mark.snapshot().remindedAt).toBeUndefined();
  });
});
