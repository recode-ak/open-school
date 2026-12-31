import { describe, expect, it } from 'bun:test';
import type { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { SchoolReviewsDqs } from './school-reviews.dqs';

// Сказанное о людях из polis — отзывами школы.

type Answer = OutputOf<typeof ListPersonAnswersUcDef>['items'][number];

const [STREAM, STUDENT, MENTOR] = [
  ...[testUuid('поток'), testUuid('студент'), testUuid('ментор')],
] as [string, string, string];

const answer = (over: Partial<Answer> = {}): Answer => ({
  ...{ roundId: testUuid(1), askedId: testUuid(2), polisId: testUuid(3) },
  occasion: { kind: 'study-ended', key: STUDENT, label: 'Учёба закончена' },
  refs: {
    ...{ streamId: STREAM, subjectId: STUDENT, mentorId: MENTOR },
    subjectOutcome: 'completed_passed',
  },
  ...{ personId: STUDENT, as: { code: 'student', label: 'студент' } },
  author: { personId: MENTOR },
  said: [
    {
      ...{ part: 'student', question: 'text', text: 'Отзыв о студенте' },
      words: 'Молодец',
    },
  ],
  ...{ finishedAt: 5, asked: 2, answered: 1, closedAt: 7 },
  ...over,
});
const page = (...items: Answer[]) =>
  new SchoolReviewsDqs(new Map([[STREAM, 'Зима']])).page(
    { items, total: items.length },
    0,
  );

describe('SchoolReviewsDqs', () => {
  it('отзыв — с автором, поводом, потоком, исходом и счётом ответивших', () => {
    expect(page(answer())).toEqual({
      reviews: [
        {
          ...{ streamId: STREAM, streamTitle: 'Зима' },
          ...{ occasion: 'Учёба закончена', subjectId: STUDENT },
          ...{ subjectOutcome: 'completed_passed', personId: STUDENT },
          ...{ as: 'student', authorId: MENTOR, text: 'Молодец' },
          ...{ writtenAt: 5, asked: 2, answered: 1 },
        },
      ],
      ...{ total: 1, skipped: 0 },
    });
  });

  it('автора не нашли — отзыв остаётся без него', () => {
    const [review] = page(answer({ author: {} })).reviews;

    expect(review).not.toHaveProperty('authorId');
    expect(review).not.toHaveProperty('takenBackAt');
  });

  const place = { part: 'student', question: 'text', text: 'Отзыв' };

  it('написан до «Готово» — день слов, а не день «Готово»', () => {
    const said = [{ ...place, words: 'Молодец', at: 1 }];

    const [review] = page(answer({ said, finishedAt: 3 })).reviews;

    expect(review).toMatchObject({ text: 'Молодец', writtenAt: 1 });
  });

  it('исправлен — новые слова и их день', () => {
    const previous = [{ words: 'Старый', until: 9 }];
    const said = [{ ...place, words: 'Новый', at: 9, previous }];

    const [review] = page(answer({ said })).reviews;

    expect(review).toMatchObject({ text: 'Новый', writtenAt: 9 });
    expect(review).not.toHaveProperty('takenBackAt');
  });

  it('снят один отзыв или весь ответ — «снят» с днём, а не молча пустой', () => {
    const one = answer({
      said: [{ ...place, previous: [{ words: 'Старый', until: 9 }] }],
    });
    const whole = answer({ said: [], erasedAt: 11 });

    const { reviews } = page(one, whole);

    expect(reviews).toMatchObject([
      { takenBackAt: 9, writtenAt: 5 },
      { takenBackAt: 11, writtenAt: 5 },
    ]);
    for (const review of reviews) expect(review).not.toHaveProperty('text');
  });

  it('круг собран не школой — сбой, а не пустой ответ', () => {
    expect(() => page(answer({ refs: {} }))).toThrow();
    expect(() => page(answer({ as: undefined }))).toThrow();
  });
});
