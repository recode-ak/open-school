import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { RoundMarkAr } from './round-mark.ar';
import type { RoundSequel } from './round-mark.types';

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

// Закрытый круг не окаменел: автор правит отзыв, а тот, о ком сказали, дописывает
// своё. Ночью об этом молчат, утром говорят по разу.
describe('RoundMarkAr: что случилось после закрытия', () => {
  const streamId = testUuid(7);
  const revised = (recipient: number): RoundSequel => ({
    ...{ kind: 'revised', recipientId: testUuid(recipient) },
    ...{ authorId: testUuid(9), relation: 'mentor', streamId },
  });
  const ownWord: RoundSequel = {
    ...{ kind: 'own_word', recipientId: testUuid(9) },
    ...{ personId: testUuid(2), streamId },
  };
  const review = (recipient: number, author = 9) => ({
    ...{ kind: 'revised' as const, recipientId: testUuid(recipient) },
    authorId: testUuid(author),
  });
  const toldMark = () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));
    expectOk(mark.tell({ told: [], missed: [] }, T0));
    return mark;
  };

  it('ждёт, пока не скажут; сказали — событие каждому и больше не ждёт', () => {
    const mark = toldMark();

    expect(expectOk(mark.follow([revised(2), ownWord], T0 + 1))).toBe(
      'waiting',
    );
    expect(mark.pullEvents()).toEqual([]);

    expect(expectOk(mark.flush(T0 + 2))).toBe('told');
    expect(mark.pullEvents()).toEqual([
      {
        name: 'peer-review.round-mark.revised',
        payload: {
          ...{ roundId: ROUND, recipientId: testUuid(2) },
          ...{ authorId: testUuid(9), relation: 'mentor', streamId },
        },
      },
      {
        name: 'peer-review.round-mark.ownWord',
        payload: {
          ...{ roundId: ROUND, recipientId: testUuid(9) },
          ...{ personId: testUuid(2), streamId },
        },
      },
    ]);
    expect(mark.snapshot()).not.toHaveProperty('waiting');
    expect(expectOk(mark.flush(T0 + 3))).toBe('unchanged');
  });

  it('правил дважды за ночь — ждёт одно', () => {
    const mark = toldMark();
    expectOk(mark.follow([revised(2)], T0 + 1));

    expect(expectOk(mark.follow([revised(2)], T0 + 2))).toBe('unchanged');
    expect(expectOk(mark.follow([revised(3)], T0 + 3))).toBe('waiting');
    expect(mark.snapshot().waiting).toEqual([revised(2), revised(3)]);
  });

  it('отзыв сняли до утра — о его правке не скажут; остальное ждёт', () => {
    const mark = toldMark();
    expectOk(mark.follow([revised(2), revised(3), ownWord], T0 + 1));

    expect(expectOk(mark.unfollow(review(2), T0 + 2))).toBe('dropped');
    expect(mark.snapshot().waiting).toEqual([revised(3), ownWord]);

    expectOk(mark.unfollow(review(3), T0 + 3));
    expect(expectOk(mark.unfollow(review(3), T0 + 4))).toBe('unchanged');
    expect(mark.snapshot().waiting).toEqual([ownWord]);
  });

  it('ждала одна правка, её отзыв сняли — не ждёт ничего', () => {
    const mark = toldMark();
    expectOk(mark.follow([revised(2)], T0 + 1));
    expectOk(mark.unfollow(review(2), T0 + 2));

    expect(mark.snapshot()).not.toHaveProperty('waiting');
  });

  it('снял один — правка другого автора о том же человеке ждёт дальше', () => {
    const mark = toldMark();
    const others = { ...revised(2), authorId: testUuid(8) } as RoundSequel;
    expectOk(mark.follow([revised(2), others], T0 + 1));

    expectOk(mark.unfollow(review(2, 8), T0 + 2));

    expect(mark.snapshot().waiting).toEqual([revised(2)]);
  });

  it('своё слово сняли — не ждёт ни у одного автора; чужое и правки ждут', () => {
    const mark = toldMark();
    const mine = { ...ownWord, recipientId: testUuid(8) } as RoundSequel;
    const others = { ...ownWord, personId: testUuid(3) } as RoundSequel;
    expectOk(mark.follow([revised(2), ownWord, mine, others], T0 + 1));

    expect(
      expectOk(
        mark.unfollow({ kind: 'own_word', personId: testUuid(2) }, T0 + 2),
      ),
    ).toBe('dropped');

    expect(mark.snapshot().waiting).toEqual([revised(2), others]);
  });

  it('ночью написал впервые и поправил — ждёт одно, о новом отзыве', () => {
    const mark = toldMark();
    const first = { ...revised(2), isFirst: true } as RoundSequel;
    expectOk(mark.follow([first], T0 + 1));

    expect(expectOk(mark.follow([revised(2)], T0 + 2))).toBe('unchanged');
    expectOk(mark.flush(T0 + 3));

    expect(mark.pullEvents()).toMatchObject([{ payload: { isFirst: true } }]);
  });

  it('о круге ещё не сказано — о правке молчит: «Новый отзыв» придёт с новым текстом; своё слово ждёт', () => {
    const mark = expectOk(RoundMarkAr.create(ROUND, T0));

    expect(expectOk(mark.follow([revised(2)], T0 + 1))).toBe('unchanged');
    expect(expectOk(mark.follow([revised(2), ownWord], T0 + 1))).toBe(
      'waiting',
    );
    expect(mark.snapshot().waiting).toEqual([ownWord]);
  });
});
