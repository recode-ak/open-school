import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { ReviewSaid } from './review-said';
import type { RoundAnswer, SaidRecord } from './review-said.types';

// Стоит ли отзыв. Школа отзывов не снимает, но в polis это может сделать другое
// приложение: слов тогда нет, и для школы такого отзыва не существует.

const PERSON = testUuid('адресат');
const DONE = 100;

type Said = SaidRecord['said'][number];
const recordOf = (
  said?: Pick<Said, 'words' | 'at' | 'previous'>,
): SaidRecord => ({
  said: said
    ? [{ ...{ part: 'student', question: 'text', text: 'Отзыв' }, ...said }]
    : [],
  finishedAt: DONE,
  occasion: { kind: 'study-ended', key: PERSON, label: 'Учёба закончена' },
});

describe('ReviewSaid.of — запись listPersonAnswers', () => {
  it('слова и день — «Готово»', () => {
    expect(ReviewSaid.of(recordOf({ words: 'Молодец' }))).toMatchObject({
      ...{ text: 'Молодец', writtenAt: DONE, firstWrittenAt: DONE },
    });
  });

  it('написан не в день «Готово» — свой день', () => {
    expect(
      ReviewSaid.of(recordOf({ words: 'Поздний', at: 150 })),
    ).toMatchObject({ writtenAt: 150, firstWrittenAt: 150 });
  });

  it('исправлен: нынешние слова и их день; день первого текста прежний', () => {
    const previous = [{ words: 'Старый', until: 200 }];

    expect(
      ReviewSaid.of(recordOf({ words: 'Новый', at: 200, previous })),
    ).toMatchObject({ text: 'Новый', writtenAt: 200, firstWrittenAt: DONE });
  });

  it('снят один отзыв или весь ответ — отзыва нет', () => {
    const previous = [{ words: 'Старый', until: 200 }];

    expect(ReviewSaid.of(recordOf({ previous }))).toBeUndefined();
    expect(ReviewSaid.of(recordOf())).toBeUndefined();
  });

  it('персональный ответ — не отзыв, хоть слова и есть', () => {
    const told = recordOf({ words: 'Моё личное' });

    expect(ReviewSaid.of({ ...told, personal: true })).toBeUndefined();
  });
});

describe('ReviewSaid.inRound — тот же отзыв в круге', () => {
  const place = { part: 'student', personId: PERSON, question: 'text' };
  const answerOf = (over: Partial<RoundAnswer>): RoundAnswer => ({
    ...{ finishedAt: DONE, said: [] },
    ...over,
  });

  it('только об этом человеке: снятый о нём и сказанное о других не мешают друг другу', () => {
    const other = { ...place, personId: testUuid('другой') };
    const answer = answerOf({
      said: [{ ...other, said: { words: 'О другом' } }],
      previous: [{ ...place, said: { words: 'Старый' }, until: 200 }],
    });

    expect(ReviewSaid.inRound(answer, PERSON)).toBeUndefined();
    expect(ReviewSaid.inRound(answer, other.personId)?.text).toBe('О другом');
  });

  it('исправлен — нынешние слова, день первого текста прежний', () => {
    const answer = answerOf({
      said: [{ ...place, said: { words: 'Новый' }, at: 200 }],
      previous: [{ ...place, said: { words: 'Старый' }, until: 200 }],
    });

    expect(ReviewSaid.inRound(answer, PERSON)).toMatchObject({
      ...{ text: 'Новый', writtenAt: 200, firstWrittenAt: DONE },
    });
  });

  it('ответ на другой вопрос листа — не отзыв', () => {
    const other = { ...place, question: 'grade' };
    const said = [{ ...other, said: { words: 'Отлично' } }];

    expect(ReviewSaid.inRound(answerOf({ said }), PERSON)).toBeUndefined();
  });

  it('«Готово» не нажато — отзыва ещё нет', () => {
    const said = [{ ...place, said: { words: 'Черновик' } }];

    expect(
      ReviewSaid.inRound(answerOf({ said, finishedAt: undefined }), PERSON),
    ).toBeUndefined();
  });
});
