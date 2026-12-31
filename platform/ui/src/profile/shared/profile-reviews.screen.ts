import { ReviewRoleSchema } from '@o-scl/domain/peer-review/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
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

const PERSON = 'c0a1b2c3-1111-4a5b-8c6d-7e8f90a1b301';
const STREAM = 'c0a1b2c3-9999-4a5b-8c6d-7e8f90a1b399';

/** Адрес примеров: отзывы о человеке как о менторе. */
const at = (page: number) =>
  ({ userId: PERSON, streamId: STREAM, role: 'mentor', page }) as const;

/**
 * Отзывы о человеке в одном потоке из кругов polis, по одной карточке.
 */
export const ProfileReviewsScreenDef = ScreenDef.define({
  name: 'profileReviews',
  label: '📥 Отзывы',
  description:
    'Отзывы о человеке в одном потоке по его роли («как о студенте» — от ментора и соучеников, «как о менторе» — от студентов), по одному, новые сверху; видны только отзывы закрытых окон. Поток обязателен: по его полису и отбираются отзывы.',
  hint: 'Что пишут о человеке студенты и менторы',
  params: v.strictObject({
    userId: F.uuid('человека, чьи отзывы показаны'),
    streamId: F.uuid('потока, в котором написаны отзывы'),
    role: ReviewRoleSchema,
    page: reviewCount('Номер карточки отзыва, с нуля'),
  }),
  reads: [GetStreamUcDef, ListPersonAnswersUcDef, GetUsersByIdsUcDef],
  data: v.object({
    review: v.optional(ReviewAnswerCard),
    index: reviewCount('Фактический номер показанной карточки, с нуля'),
    total: reviewCount('Число отзывов о человеке в этом потоке и роли'),
  }),
  actions: {
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущий отзыв: тот же человек, поток и роль.',
      hint: 'Вернуться к более новому отзыву',
      to: (): readonly AnyScreenDef[] => [ProfileReviewsScreenDef],
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующий отзыв: тот же человек, поток и роль.',
      hint: 'Показать более ранний отзыв',
      to: (): readonly AnyScreenDef[] => [ProfileReviewsScreenDef],
    },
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
    single: {
      label: 'Единственный',
      description: 'Один отзыв: без номера и листания.',
      params: at(0),
      data: { review: REVIEW_TO_MENTOR, index: 0, total: 1 },
    },
    middle: {
      label: 'Вторая из трёх',
      description: 'Средняя карточка: листание в обе стороны.',
      params: at(1),
      data: { review: EARLIER_REVIEW_TO_MENTOR, index: 1, total: 3 },
    },
    revised: {
      label: 'Исправлен, своё слово рядом',
      description: 'Открыл адресат: видны прежний текст и «Дописать своё».',
      params: at(0),
      data: { review: REVISED_REVIEW, index: 0, total: 1 },
    },
    empty: {
      label: 'Отзывов нет',
      description:
        'Об этом человеке в потоке ещё не писали; нейтральная фраза.',
      params: { ...at(0), role: 'student' },
      data: { index: 0, total: 0 },
    },
  },
});
