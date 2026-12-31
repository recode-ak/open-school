import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { ReviewSaid } from './review-said';
import type { RoundAnswer, SaidRecord } from './review-said.types';

// Стоит ли отзыв. Отметки «снят» у polis нет, когда автор снял один отзыв из
// нескольких: есть вопрос без слов и прежний текст.

const PERSON = testUuid('адресат');
const DONE = 100;

type Said = SaidRecord['said'][number];
const recordOf = (
  said?: Pick<Said, 'words' | 'at' | 'previous'>,
  erasedAt?: number,
): SaidRecord => ({
  said: said
    ? [{ ...{ part: 'student', question: 'text', text: 'Отзыв' }, ...said }]
    : [],
  finishedAt: DONE,
  ...(erasedAt !== undefined && { erasedAt }),
});

describe('ReviewSaid.of — запись listPersonAnswers', () => {
  it('стоит: слова и день — «Готово»', () => {
    const review = ReviewSaid.of(recordOf({ words: 'Молодец' }));

    expect(review.text).toBe('Молодец');
    expect(review.writtenAt).toBe(DONE);
    expect(review.takenBackAt).toBeUndefined();
    expect(review.past).toEqual([]);
  });

  it('исправлен: день нового слова, снятым не считается', () => {
    const review = ReviewSaid.of(
      recordOf({
        ...{ words: 'Новый', at: 200 },
        previous: [{ words: 'Старый', until: 200 }],
      }),
    );

    expect(review.text).toBe('Новый');
    expect(review.writtenAt).toBe(200);
    expect(review.takenBackAt).toBeUndefined();
    expect(review.past).toEqual([
      { text: 'Старый', until: 200, isTakenBack: false },
    ]);
  });

  it('снят: слов нет, прежние есть; день снятия — «до» последнего из них', () => {
    const review = ReviewSaid.of(
      recordOf({
        previous: [
          { words: 'Первый', until: 200 },
          { words: 'Второй', at: 200, until: 300 },
        ],
      }),
    );

    expect(review.text).toBeUndefined();
    expect(review.takenBackAt).toBe(300);
    expect(review.writtenAt).toBe(200);
    expect(review.past.map(({ isTakenBack }) => isTakenBack)).toEqual([
      ...[false, true],
    ]);
  });

  it('написан впервые — день первого текста: правка и снятие его не меняют', () => {
    const past = { words: 'Старый', until: 200 };
    const firstOf = (said: Parameters<typeof recordOf>[0]) =>
      ReviewSaid.of(recordOf(said)).firstWrittenAt;

    expect(firstOf({ words: 'Молодец' })).toBe(DONE);
    expect(firstOf({ words: 'Поздний', at: 150 })).toBe(150);
    expect(firstOf({ words: 'Новый', at: 200, previous: [past] })).toBe(DONE);
    expect(firstOf({ previous: [{ ...past, at: 150 }] })).toBe(150);
  });

  it('снял и написал заново — стоит; прежний помечен снятым', () => {
    const review = ReviewSaid.of(
      recordOf({
        ...{ words: 'Заново', at: 400 },
        previous: [{ words: 'Старый', until: 200 }],
      }),
    );

    expect(review.takenBackAt).toBeUndefined();
    expect(review.past).toEqual([
      { text: 'Старый', until: 200, isTakenBack: true },
    ]);
  });

  it('стёрли весь ответ — снят, день — erasedAt', () => {
    const review = ReviewSaid.of(recordOf(undefined, 500));

    expect(review.text).toBeUndefined();
    expect(review.takenBackAt).toBe(500);
  });
});

describe('ReviewSaid.inRound — тот же отзыв в круге', () => {
  const place = { part: 'student', personId: PERSON, question: 'text' };
  const answerOf = (over: Partial<RoundAnswer>): RoundAnswer => ({
    ...{ finishedAt: DONE, said: [] },
    ...over,
  });

  it('только об этом человеке: сказанное о других не мешает', () => {
    const other = { ...place, personId: testUuid('другой') };
    const answer = answerOf({
      said: [{ ...other, said: { words: 'О другом' } }],
      previous: [{ ...place, said: { words: 'Старый' }, until: 200 }],
    });

    const review = ReviewSaid.inRound(answer, PERSON);

    expect(review?.text).toBeUndefined();
    expect(review?.takenBackAt).toBe(200);
    expect(ReviewSaid.inRound(answer, other.personId)?.text).toBe('О другом');
  });

  it('ответ на другой вопрос листа — не отзыв', () => {
    const other = { ...place, question: 'grade' };
    const answer = answerOf({
      said: [{ ...other, said: { words: 'Отлично' } }],
      previous: [],
    });

    expect(ReviewSaid.inRound(answer, PERSON)).toBeUndefined();
  });

  it('стёрт с ответом — прежний помечен снятым', () => {
    const previous = [
      {
        ...place,
        said: { words: 'Старый' },
        until: 200,
        erased: true as const,
      },
    ];

    expect(
      ReviewSaid.inRound(answerOf({ previous, erasedAt: 200 }), PERSON)?.past,
    ).toEqual([{ text: 'Старый', until: 200, isTakenBack: true }]);
  });

  it('о человеке не сказано ничего и никогда — отзыва нет', () => {
    expect(ReviewSaid.inRound(answerOf({}), PERSON)).toBeUndefined();
    expect(
      ReviewSaid.inRound(answerOf({ finishedAt: undefined }), PERSON),
    ).toBeUndefined();
  });
});
