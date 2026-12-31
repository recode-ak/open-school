import { expect, test } from 'bun:test';
import { REVIEW_WHOLE_ON_CARD, type ReviewAnswerCard } from '@o-scl/ui';
import { testUuid } from 'dmg-core/testing';
import { ReviewCardMoves } from './review-card-moves';

// Ходы с карточки отзыва: куда ведут и кому видны.

const ADDRESS = {
  ...{ roundId: testUuid('круг'), askedId: testUuid('ответ') },
  personId: testUuid('адресат'),
};
const CARD: ReviewAnswerCard = {
  occasion: { label: 'Учёба закончена' },
  ...{ author: { role: 'student' }, recipient: { role: 'mentor' } },
  ...{ writtenAt: 1, text: 'Объясняет понятно.', asked: 1, answered: 1 },
  ...{ address: ADDRESS, hasPast: false, isAboutMe: false, isMine: false },
};

const visibleOn = (review?: ReviewAnswerCard) => {
  const { history, ownWord, myReview } = ReviewCardMoves.availability;
  const at = { data: { review } };
  return {
    history: history(at).kind,
    ownWord: ownWord(at).kind,
    myReview: myReview(at).kind,
  };
};
const [YES, NO] = ['available', 'hidden'] as const;

test('к прежнему тексту — по адресу отзыва, к своему слову — по кругу, к окну — по своему ответу', () => {
  const { history, ownWord, myReview } = ReviewCardMoves.actions;
  const at = { data: { review: CARD } };

  expect(history.done(at).params).toEqual({ ...ADDRESS, page: 0 });
  expect(ownWord.done(at).params).toEqual({ roundId: ADDRESS.roundId });
  expect(myReview.done(at).params).toEqual({ campaignId: ADDRESS.askedId });
});

test('длинный отзыв карточка могла обрезать — ход к целому есть и без прежнего', () => {
  const long = (length: number) =>
    visibleOn({ ...CARD, text: 'с'.repeat(length) }).history;

  expect(long(REVIEW_WHOLE_ON_CARD + 1)).toBe(YES);
  expect(long(REVIEW_WHOLE_ON_CARD)).toBe(NO);
});

test('прежнее — когда оно есть или рядом своё слово; своё — только адресату, правка — только автору', () => {
  const word = { text: 'Спасибо', at: 2, isRevised: false };

  const none = { history: NO, ownWord: NO, myReview: NO };

  expect(visibleOn(CARD)).toEqual(none);
  expect(visibleOn({ ...CARD, hasPast: true }).history).toBe(YES);
  expect(visibleOn({ ...CARD, ownWord: word }).history).toBe(YES);
  expect(visibleOn({ ...CARD, isAboutMe: true }).ownWord).toBe(YES);
  expect(visibleOn({ ...CARD, isMine: true }).myReview).toBe(YES);
  expect(visibleOn()).toEqual(none);
});
