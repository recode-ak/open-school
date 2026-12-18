import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { ReviewDirectionSchema } from './review.state';

/** Поля события отзыва: кто, кому, в каком окне и потоке. */
const reviewPayload = v.object({
  reviewId: F.uuid('отзыва'),
  campaignId: F.uuid('кампании отзывов'),
  scopeId: F.uuid('скоупа (потока) — для адресации UI-подписчиков'),
  authorId: F.uuid('автора отзыва'),
  recipientId: F.uuid('адресата отзыва'),
  direction: ReviewDirectionSchema,
});

/**
 * События агрегата `review`.
 *
 * `created` — отзыв записан впервые; `rewritten` — автор заменил текст
 * другим: адресат узнаёт о замене, как о новом отзыве (принцип «Изменилось
 * сообщённое»). Повтор того же текста события не даёт.
 */
export const ReviewEvents = EventDef.define('peer-review.review', {
  created: {
    label: 'Отзыв записан впервые',
    description:
      'Первая запись отзыва парой (кампания, автор, адресат); подписчик уведомляет адресата.',
    payload: reviewPayload,
  },
  rewritten: {
    label: 'Текст отзыва заменён',
    description:
      'Автор заменил текст своего отзыва другим; подписчик уведомляет адресата о замене.',
    payload: reviewPayload,
  },
});
