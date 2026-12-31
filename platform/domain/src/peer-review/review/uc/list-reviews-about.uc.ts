import { allowAll, F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ReviewArDef } from '../review.ar';
import { ReviewRoleSchema } from '../review.state';
import { ReviewSnapshotSchema } from '../review.types';

/**
 * Отзывы о человеке, новые наверху (`createdAt` ↓, затем `uuid` ↓); по всем
 * потокам или ограниченные потоком `scopeId` и ролью адресата `role` (по «и»).
 * `userId` — выбор читателя, а не субъект: тексты отзывов видит любой
 * пользователь (решение 6 spec трека `my-profile`), поэтому `allowAll`.
 * Неизвестный человек и человек без отзывов отвечают одинаково — пустым
 * списком. Сборка — `ReviewsAboutDqs`.
 */
export const ListReviewsAboutUcDef = UseCaseDef.define({
  name: 'listReviewsAbout',
  label: 'Отзывы о человеке',
  description:
    'Плоский список отзывов, адресованных указанному человеку; можно сузить потоком и ролью адресата.',
  type: 'query',
  aggregate: ReviewArDef,
  callers: ['user'],
  policy: allowAll,
  input: v.object({
    userId: F.uuid('человека, чьи отзывы нужны'),
    scopeId: v.optional(F.uuid('потока, которым ограничить отзывы')),
    role: v.pipe(
      v.optional(ReviewRoleSchema),
      v.description(
        'Роль адресата: студенту адресованы отзывы студентов и ментора, ментору — студентов',
      ),
    ),
  }),
  output: v.object({
    reviews: v.pipe(
      v.array(ReviewSnapshotSchema),
      v.description('Новые наверху'),
    ),
  }),
  errors: [],
});

/** Отзывы о человеке — для UI и внешних модулей. */
export type ReviewsAboutProjection = OutputOf<typeof ListReviewsAboutUcDef>;
