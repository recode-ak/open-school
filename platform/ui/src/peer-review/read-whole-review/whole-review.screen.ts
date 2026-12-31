import { REVIEW_TEXT_MAX_LENGTH } from '@o-scl/domain/peer-review/contract';
import {
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ScopeReviewsScreenDef } from '../read-scope-reviews/scope-reviews.screen';
import { reviewCount } from '../shared/review-data';
import { CAMPAIGN_A, STREAM_A, STUDENT } from '../shared/review-examples';

const personName = (who: string) =>
  v.optional(
    v.pipe(v.string(), v.description(`${who}; нет — имя не прочитано`)),
  );

const entry = v.pipe(
  v.object({
    kind: v.pipe(
      v.picklist(['review', 'ownWord']),
      v.description('Отзыв автора или ответ того, о ком сказано'),
    ),
    text: F.sensitive(v.pipe(v.string(), v.description('Текст'))),
    at: F.timestamp('когда написано'),
  }),
  v.description('Один текст целиком: на странице — один'),
);

const EXAMPLE = {
  ...{ status: 'shown', streamId: STREAM_A },
  ...{ author: 'Анна Ли', recipient: 'Лия Сон' },
} as const;
const WRITTEN = Date.UTC(2027, 0, 5, 9);
const REVIEW = {
  ...{ kind: 'review', text: 'Старалась весь поток.', at: WRITTEN },
} as const;

const params = (page: number) => ({
  roundId: '00000000-0000-4000-8000-0000000e0501',
  ...{ askedId: CAMPAIGN_A, personId: STUDENT, page },
});

/**
 * Длинный отзыв и ответ на него целиком: карточка обрезает то, чему не хватило
 * места. Только нынешний текст — что было до правки, школа не показывает.
 */
export const WholeReviewScreenDef = ScreenDef.define({
  name: 'wholeReview',
  label: '🕓 Целиком',
  description:
    'Отзыв и ответ на него целиком, по одному тексту на странице: чьи и когда написаны. Видно всем, когда окно отзывов закрыто.',
  hint: 'Дочитай то, что не поместилось',
  params: v.strictObject({
    roundId: F.uuid('круга в polis'),
    askedId: F.uuid('строки спрошенного: чей отзыв'),
    personId: F.uuid('того, о ком отзыв'),
    page: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Номер текста, с нуля'),
    ),
  }),
  reads: [GetRoundUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: v.pipe(
      v.picklist(['shown', 'missing']),
      v.description('Текст показан; такого отзыва нет'),
    ),
    streamId: v.optional(F.uuid('потока; нет — отзыва нет')),
    author: personName('Имя автора отзыва'),
    recipient: personName('Имя того, о ком отзыв'),
    entry: v.optional(entry),
    index: reviewCount('Номер показанного текста, с нуля'),
    total: reviewCount('Сколько всего текстов'),
  }),
  actions: {
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущий текст.',
      hint: 'Вернуться к отзыву',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующий текст.',
      hint: 'Показать ответ на отзыв',
    },
    toReviews: {
      label: '💬 К отзывам',
      description: 'Отзывы того же потока.',
      hint: 'Вернуться к отзывам потока',
      to: (): readonly AnyScreenDef[] => [ScopeReviewsScreenDef],
    },
  },
  catches: [RoundErrors.NOT_FOUND, CoreErrors.SERVICE_UNAVAILABLE],
  examples: {
    review: {
      label: 'Отзыв целиком',
      description: 'Ответа на отзыв нет: один текст, без листания.',
      params: params(0),
      data: { ...{ ...EXAMPLE, index: 0, total: 1 }, entry: REVIEW },
    },
    ownWord: {
      label: 'Ответ на отзыв',
      description: 'Ответ того, о ком отзыв, второй страницей.',
      params: params(1),
      data: {
        ...{ ...EXAMPLE, index: 1, total: 2 },
        entry: { ...REVIEW, kind: 'ownWord', text: 'Проект доделала.' },
      },
    },
    missing: {
      label: 'Отзыва нет',
      description: 'Кнопка из старого сообщения.',
      params: params(0),
      data: { status: 'missing', index: 0, total: 0 },
    },
    longest: {
      label: 'Предельный текст',
      description: 'Текст предельной длины, имена не прочитаны.',
      params: params(0),
      data: {
        ...{ status: 'shown', streamId: STREAM_A, index: 0, total: 2 },
        entry: {
          ...REVIEW,
          text: 'Слово '
            .repeat(REVIEW_TEXT_MAX_LENGTH)
            .slice(0, REVIEW_TEXT_MAX_LENGTH),
        },
      },
    },
  },
});
