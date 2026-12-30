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

    expect(expectOk(mark.tell([told(2), told(3)], T0 + 1))).toBe('told');
    expect(mark.pullEvents()).toEqual(
      [told(2), told(3)].map((payload) => ({
        name: 'peer-review.round-mark.told',
        payload: { roundId: ROUND, ...payload },
      })),
    );
    const before = mark.snapshot();
    expect(before).toMatchObject({ uuid: ROUND, toldAt: T0 + 1 });

    expect(expectOk(mark.tell([told(2)], T0 + 2))).toBe('unchanged');
    expect(mark.snapshot()).toEqual(before);
    expect(mark.pullEvents()).toEqual([]);
  });

  it('никто ничего не сказал — отметка есть, событий нет', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));

    expect(expectOk(mark.tell([], T0 + 1))).toBe('told');
    expect(mark.snapshot().toldAt).toBe(T0 + 1);
    expect(mark.pullEvents()).toEqual([]);
  });
});
