import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { ListStreamsUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewHistoryScreenDef } from '../../peer-review/read-review-history/review-history.screen';
import { ReviewAnswerCard } from '../../peer-review/read-scope-reviews/review-answer-card';
import {
  EARLIER_REVIEW_TO_MENTOR,
  REVIEW_TO_MENTOR,
  REVISED_REVIEW,
} from '../../peer-review/read-scope-reviews/review-answer-examples';
import { REVIEW_CARD_ACTIONS } from '../../peer-review/read-scope-reviews/review-card-texts';
import { ReviewOwnWordScreenDef } from '../../peer-review/say-own-review-word/review-own-word.screen';
import { reviewCount } from '../../peer-review/shared/review-data';
import { ReviewRoundScreenDef } from '../../peer-review/shared/review-round.screen';

/**
 * Отзывы студентов о менторах школы из кругов polis, по одной карточке, новые
 * сверху; номер больше последней — последняя.
 */
export const SchoolReviewsScreenDef = ScreenDef.define({
  name: 'schoolReviews',
  label: 'Отзывы о школе',
  description:
    'Отзывы студентов о менторах в потоках школы. Потоков больше ста — отзывы ста последних, и экран об этом говорит.',
  params: v.strictObject({
    page: reviewCount('Номер карточки отзыва, с нуля'),
  }),
  reads: [ListStreamsUcDef, ListPersonAnswersUcDef, GetUsersByIdsUcDef],
  data: v.object({
    review: v.optional(ReviewAnswerCard),
    index: reviewCount('Фактический номер показанной карточки, с нуля'),
    total: reviewCount('Число отзывов о школе'),
    onlyLatest: v.optional(
      F.int('Отзывы только стольких последних потоков; нет — всех'),
    ),
  }),
  actions: {
    prev: { label: '◀️ Пред.', description: 'Предыдущий отзыв.' },
    next: { label: 'След. ▶️', description: 'Следующий отзыв.' },
    history: {
      ...REVIEW_CARD_ACTIONS.history,
      to: (): readonly AnyScreenDef[] => [ReviewHistoryScreenDef],
    },
    myReview: {
      ...REVIEW_CARD_ACTIONS.myReview,
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
    ownWord: {
      ...REVIEW_CARD_ACTIONS.ownWord,
      to: (): readonly AnyScreenDef[] => [ReviewOwnWordScreenDef],
    },
  },
  examples: {
    revised: {
      label: 'Исправлен, своё слово рядом',
      description: 'Открыл адресат: видны прежний текст и «Дописать своё».',
      params: { page: 0 },
      data: { review: REVISED_REVIEW, index: 0, total: 1 },
    },
    empty: {
      label: 'Отзывов нет',
      description: 'О менторах школы ещё не писали.',
      params: { page: 0 },
      data: { index: 0, total: 0 },
    },
    single: {
      label: 'Один отзыв',
      description: 'Единственная карточка — без номера и листания.',
      params: { page: 0 },
      data: { review: REVIEW_TO_MENTOR, index: 0, total: 1 },
    },
    middle: {
      label: 'Вторая из трёх',
      description: 'Средняя карточка — листание в обе стороны.',
      params: { page: 1 },
      data: { review: EARLIER_REVIEW_TO_MENTOR, index: 1, total: 3 },
    },
    onlyLatest: {
      label: 'Потоков больше ста',
      description: 'Показаны отзывы ста последних потоков — это сказано.',
      params: { page: 0 },
      data: { review: REVIEW_TO_MENTOR, index: 0, total: 240, onlyLatest: 100 },
    },
    unknownNames: {
      label: 'Имена неизвестны',
      description: 'Профили ментора и автора не найдены.',
      params: { page: 0 },
      data: {
        review: {
          ...REVIEW_TO_MENTOR,
          occasion: { label: 'Учёба закончена', stream: 'JS Core — Поток 1' },
          author: { role: 'student', status: 'completed_passed' },
          recipient: { role: 'mentor' },
        },
        index: 0,
        total: 1,
      },
    },
  },
});
