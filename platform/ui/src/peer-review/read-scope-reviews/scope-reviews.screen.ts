import { REVIEW_TEXT_MAX_LENGTH } from '@o-scl/domain/peer-review/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamMembersUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCardScreenDef } from '../../streams/view-stream/stream-card.screen';
import { ReviewHistoryScreenDef } from '../read-review-history/review-history.screen';
import { ReviewOwnWordScreenDef } from '../say-own-review-word/review-own-word.screen';
import { reviewCount } from '../shared/review-data';
import { STREAM_A, STREAM_TITLE } from '../shared/review-examples';
import { ReviewRoundScreenDef } from '../shared/review-round.screen';
import { ReviewAnswerCard } from './review-answer-card';
import {
  EARLIER_REVIEW_TO_MENTOR,
  LONGEST_REVIEW,
  REVIEW_TO_MENTOR,
  REVISED_REVIEW,
  TAKEN_BACK_REVIEW,
} from './review-answer-examples';
import { REVIEW_CARD_ACTIONS } from './review-card-texts';

/** Адрес примеров: поток и номер карточки. */
const at = (page: number) => ({ streamId: STREAM_A, page });

/** Длинное имя для худшего примера (40 знаков — предел имени). */
const LONG_NAME = 'Константин Александрович Вымышленный-Прим';

/**
 * Отзывы потока из кругов polis, по одной карточке, новые сверху; номер за
 * концом — последняя.
 */
export const ScopeReviewsScreenDef = ScreenDef.define({
  name: 'scopeReviews',
  label: '💬 Отзывы потока',
  description:
    'Отзывы потока по одному, новые сверху: повод с потоком и сроком учёбы, дата, автор и адресат с ролью и статусом, сколько ответило, листание; изменён или снят, прежний текст и своё слово адресата. Видны отзывы только закрытых окон.',
  hint: 'Прочитай, что участники потока написали друг о друге',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    page: reviewCount('Номер карточки отзыва, с нуля'),
    reviewId: v.optional(
      F.uuid(
        'отзыва из прежней ссылки; больше не ищется — открывается карточка по номеру',
      ),
    ),
  }),
  reads: [GetStreamMembersUcDef, ListPersonAnswersUcDef, GetUsersByIdsUcDef],
  data: v.object({
    review: v.optional(ReviewAnswerCard),
    index: reviewCount('Фактический номер показанной карточки, с нуля'),
    total: reviewCount('Число отзывов потока'),
  }),
  actions: {
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущий отзыв.',
      hint: 'Вернуться к более новому отзыву',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующий отзыв.',
      hint: 'Показать более ранний отзыв',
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
    toStream: {
      label: '⬅️ К потоку',
      description: 'Возврат в карточку потока.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  examples: {
    empty: {
      label: 'Отзывов нет',
      description: 'Ни в одном закрытом окне потока ничего не написали.',
      params: at(0),
      data: { index: 0, total: 0 },
    },
    toMentor: {
      label: 'Студент о менторе',
      description: 'Единственный отзыв: без листания.',
      params: at(0),
      data: { review: REVIEW_TO_MENTOR, index: 0, total: 1 },
    },
    toClassmate: {
      label: 'Студент о соученике',
      description:
        'Средняя карточка: у соученика статус «учится», листание в обе стороны.',
      params: at(1),
      data: {
        review: {
          ...EARLIER_REVIEW_TO_MENTOR,
          recipient: {
            name: 'Ольга Студентова',
            role: 'student',
            status: 'studying',
          },
          text: 'Надёжный напарник по проекту.',
        },
        index: 1,
        total: 3,
      },
    },
    toLeftStudent: {
      label: 'Ментор об ушедшем',
      description: 'Последняя карточка: повод — уход из потока.',
      params: at(2),
      data: {
        review: {
          ...REVIEW_TO_MENTOR,
          occasion: { ...REVIEW_TO_MENTOR.occasion, label: 'Уход из потока' },
          author: { name: 'Алексей Ментор', role: 'mentor' },
          recipient: {
            name: 'Иван Студент',
            role: 'student',
            status: 'dropped',
          },
          text: 'Рос от занятия к занятию, жаль, что ушёл.',
        },
        index: 2,
        total: 3,
      },
    },
    revised: {
      label: 'Исправлен, своё слово рядом',
      description: 'Открыл адресат: видны прежний текст и «Дописать своё».',
      params: at(0),
      data: { review: REVISED_REVIEW, index: 0, total: 1 },
    },
    takenBack: {
      label: 'Снят',
      description: 'Автор снял отзыв: вместо текста — день снятия.',
      params: at(0),
      data: { review: TAKEN_BACK_REVIEW, index: 0, total: 1 },
    },
    longestOwnWord: {
      label: 'Отзыв и слово предельной длины',
      description: 'Отзыв целиком, слово обрезано: дочитывают отдельно.',
      params: at(0),
      data: { review: LONGEST_REVIEW, index: 0, total: 1 },
    },
    unknownNames: {
      label: 'Имена неизвестны',
      description:
        'Профили не найдены, дня окончания учёбы в круге нет — строки об учёбе нет.',
      params: at(0),
      data: {
        review: {
          ...REVIEW_TO_MENTOR,
          occasion: { label: 'Уход из потока', stream: STREAM_TITLE },
          author: { role: 'student', status: 'never_started' },
          recipient: { role: 'mentor' },
          text: 'Так и не вышел на связь.',
        },
        index: 0,
        total: 1,
      },
    },
    longest: {
      label: 'Предельный отзыв',
      description:
        'Худший случай длины: текст предельной длины, длинные имена и название потока.',
      params: at(4),
      data: {
        review: {
          ...REVIEW_TO_MENTOR,
          occasion: {
            ...REVIEW_TO_MENTOR.occasion,
            stream: `${STREAM_TITLE} — ${'Углублённый курс '.repeat(4)}`.slice(
              0,
              80,
            ),
            mentor: LONG_NAME,
          },
          author: {
            name: LONG_NAME,
            role: 'student',
            status: 'completed_not_passed',
          },
          recipient: { name: LONG_NAME, role: 'student', status: 'studying' },
          text: 'Слово '
            .repeat(REVIEW_TEXT_MAX_LENGTH)
            .slice(0, REVIEW_TEXT_MAX_LENGTH),
        },
        index: 4,
        total: 12,
      },
    },
  },
});
