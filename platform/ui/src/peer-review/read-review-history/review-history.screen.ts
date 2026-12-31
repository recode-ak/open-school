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
import { EXAMPLE_CLOSES_AT } from '../shared/review-round-data';

const personName = (who: string) =>
  v.optional(
    v.pipe(v.string(), v.description(`${who}; нет — имя не прочитано`)),
  );

const entry = v.pipe(
  v.object({
    kind: v.pipe(
      v.picklist(['review', 'ownWord']),
      v.description('Чьё: отзыв автора или своё слово того, о ком сказано'),
    ),
    text: F.sensitive(v.pipe(v.string(), v.description('Текст'))),
    at: v.optional(
      F.timestamp('слова, которое стоит сейчас; нет — слово прежнее'),
    ),
    until: v.optional(
      F.timestamp('когда текст сменили или сняли; нет — стоит сейчас'),
    ),
    erased: v.optional(
      v.pipe(v.literal(true), v.description('Сняли; нет — исправили')),
    ),
  }),
  v.description('Одно сказанное: на странице — одно'),
);

const EXAMPLE = {
  ...{ status: 'shown', streamId: STREAM_A },
  ...{ author: 'Анна Ли', recipient: 'Лия Сон' },
} as const;
const UNTIL = Date.UTC(2027, 0, 5, 9);

const params = (page: number) => ({
  roundId: '00000000-0000-4000-8000-0000000e0501',
  ...{ askedId: CAMPAIGN_A, personId: STUDENT, page },
});

/**
 * Прежний текст одного отзыва и своего слова рядом с ним. Своё слово, что стоит
 * сейчас, и длинный отзыв — первыми: на карточке целиком им может не быть места.
 */
export const ReviewHistoryScreenDef = ScreenDef.define({
  name: 'reviewHistory',
  label: '🕓 Прежний текст',
  description:
    'Что в отзыве и в своём слове рядом с ним было раньше, по одному тексту на странице: чьё, до какого дня и что с ним стало; первым — то, что стоит сейчас, если на карточке ему могло не хватить места. Видно всем, когда окно отзывов закрыто.',
  hint: 'Посмотри, что было написано до правки',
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
      v.picklist(['shown', 'none', 'open', 'missing']),
      v.description(
        'Текст показан; прежнего нет; окно ещё открыто; такого отзыва нет',
      ),
    ),
    streamId: v.optional(F.uuid('потока; нет — отзыва нет')),
    closesAt: v.optional(F.timestamp('когда окно закроется; нет — закрыто')),
    author: personName('Имя автора отзыва'),
    recipient: personName('Имя того, о ком отзыв'),
    entry: v.optional(entry),
    index: reviewCount('Номер показанного текста, с нуля'),
    total: reviewCount('Сколько всего текстов'),
  }),
  actions: {
    prev: {
      label: '◀️ Пред.',
      description: 'Более новый текст.',
      hint: 'Вернуться к более новому тексту',
    },
    next: {
      label: 'След. ▶️',
      description: 'Более ранний текст.',
      hint: 'Показать более ранний текст',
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
    revised: {
      label: 'Отзыв исправили',
      description: 'Один прежний текст, без листания.',
      params: params(0),
      data: {
        ...{ ...EXAMPLE, index: 0, total: 1 },
        entry: { kind: 'review', text: 'Старалась весь поток.', until: UNTIL },
      },
    },
    erased: {
      label: 'Отзыв сняли',
      description: 'Последний из трёх текстов.',
      params: params(2),
      data: {
        ...{ ...EXAMPLE, index: 2, total: 3 },
        entry: {
          ...{ kind: 'review', text: 'Старалась весь поток.', until: UNTIL },
          erased: true,
        },
      },
    },
    ownWord: {
      label: 'Своё слово',
      description: 'Слово, что стоит рядом с отзывом сейчас.',
      params: params(0),
      data: {
        ...{ ...EXAMPLE, index: 0, total: 2 },
        entry: { kind: 'ownWord', text: 'Проект доделала.', at: UNTIL },
      },
    },
    whole: {
      label: 'Отзыв целиком',
      description: 'Длинный отзыв, что стоит сейчас: карточка его обрезала.',
      params: params(0),
      data: {
        ...{ ...EXAMPLE, index: 0, total: 2 },
        entry: { kind: 'review', text: 'Старалась весь поток.', at: UNTIL },
      },
    },
    none: {
      label: 'Прежнего нет',
      description: 'Отзыв не меняли, своего слова рядом нет.',
      params: params(0),
      data: { status: 'none', streamId: STREAM_A, index: 0, total: 0 },
    },
    open: {
      label: 'Окно открыто',
      description: 'Прочесть можно будет, когда окно закроется.',
      params: params(0),
      data: {
        ...{ status: 'open', streamId: STREAM_A, index: 0, total: 0 },
        closesAt: EXAMPLE_CLOSES_AT,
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
      params: params(1),
      data: {
        ...{ status: 'shown', streamId: STREAM_A, index: 1, total: 12 },
        entry: {
          kind: 'review',
          text: 'Слово '
            .repeat(REVIEW_TEXT_MAX_LENGTH)
            .slice(0, REVIEW_TEXT_MAX_LENGTH),
          ...{ until: UNTIL, erased: true },
        },
      },
    },
  },
});
