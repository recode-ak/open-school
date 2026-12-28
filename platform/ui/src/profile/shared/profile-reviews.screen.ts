import {
  GetReviewOccasionsUcDef,
  ListReviewsAboutUcDef,
  ReviewRoleSchema,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewCard } from '../../peer-review/shared/review-card';

const MARINA = 'c0a1b2c3-1111-4a5b-8c6d-7e8f90a1b301';
const STREAM = 'c0a1b2c3-9999-4a5b-8c6d-7e8f90a1b399';

/** Старт потока примеров: 01.09.2026. */
const STARTED = Date.UTC(2026, 8, 1, 4, 0);
/** Итог автора примеров: 18.09.2026. */
const SETTLED = Date.UTC(2026, 8, 18, 12, 0);
/** Время отзыва примеров: 20.09.2026 10:00 UTC. */
const AT = Date.UTC(2026, 8, 20, 10, 0);

/** Карточка примеров: отзыв студента о менторе — Марине. */
const CARD = {
  occasion: {
    context: 'stream_fate',
    stream: 'JS Core — Поток 1',
    mentor: 'Марина Иванова',
    studiedFrom: STARTED,
    settledAt: SETTLED,
  },
  writtenAt: AT,
  author: { name: 'Иван Студент', role: 'student', status: 'completed_passed' },
  recipient: { name: 'Марина Иванова', role: 'mentor' },
  text: 'Объясняет понятно, всегда на связи.',
} as const;

/**
 * Одна карточка отзыва на странице (общая `ReviewCard` модуля `peer-review`);
 * автор отзыва виден. Возврат — автокнопка «Назад» беседы.
 */
export const ProfileReviewsScreenDef = ScreenDef.define({
  name: 'profileReviews',
  label: '📥 Отзывы',
  description:
    'Отзывы о человеке в одном потоке по роли адресата («как о студенте» или «как о менторе»), по одному, новые сверху: всегда `listReviewsAbout` с `userId`, потоком и ролью — для своих и чужих один путь. Шапка: сколько отзывов; повод, поток, ментор и имена — для показанной карточки. Читаются обязательно список, повод и имена; поток (`getStream`) декоративен — без него карточка короче, а промолчал сервис потоков — на месте названия «данные не получены».',
  hint: 'Что пишут о человеке студенты и менторы',
  params: v.strictObject({
    userId: F.uuid('человека, чьи отзывы показаны'),
    streamId: F.uuid('потока, в котором написаны отзывы'),
    role: ReviewRoleSchema,
    page: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Номер карточки отзыва, с нуля'),
    ),
  }),
  reads: [
    ListReviewsAboutUcDef,
    GetReviewOccasionsUcDef,
    GetStreamUcDef,
    GetUsersByIdsUcDef,
  ],
  data: v.object({
    review: v.optional(ReviewCard),
    index: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Фактический номер показанной карточки, с нуля'),
    ),
    total: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Число отзывов о человеке в этом потоке и роли'),
    ),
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
  },
  examples: {
    single: {
      label: 'Единственный',
      description: 'Один отзыв: без индикатора и листания.',
      params: { userId: MARINA, streamId: STREAM, role: 'mentor', page: 0 },
      data: { review: CARD, index: 0, total: 1 },
    },
    middle: {
      label: 'Вторая из трёх',
      description: 'Средняя карточка: листание в обе стороны.',
      params: { userId: MARINA, streamId: STREAM, role: 'mentor', page: 1 },
      data: {
        review: {
          ...CARD,
          author: { ...CARD.author, status: 'completed_not_passed' },
          writtenAt: AT + 86_400_000,
          text: 'Сложно, но полезно.',
        },
        index: 1,
        total: 3,
      },
    },
    streamSilent: {
      label: 'Сервис потоков молчит',
      description:
        'Названия потока и начала учёбы не узнать: «Поток: данные не получены», срок учёбы — только итогом.',
      params: { userId: MARINA, streamId: STREAM, role: 'mentor', page: 0 },
      data: {
        review: {
          ...CARD,
          occasion: {
            context: 'stream_fate',
            streamSilent: true,
            mentor: 'Марина Иванова',
            settledAt: SETTLED,
          },
        },
        index: 0,
        total: 1,
      },
    },
    empty: {
      label: 'Отзывов нет',
      description:
        'Об этом человеке в потоке ещё не писали; нейтральная фраза.',
      params: { userId: MARINA, streamId: STREAM, role: 'student', page: 0 },
      data: { index: 0, total: 0 },
    },
  },
});
