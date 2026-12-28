import { CampaignContextSchema } from '@o-scl/domain/peer-review/contract';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';
import { ReviewSide } from './review-data';

/**
 * Статус участника отзыва в потоке: исход учёбы или «учится». У автора-студента
 * — снимок исхода на момент отзыва, у студента, по чьему итогу открыта
 * кампания, — исход кампании, у одногруппника — статус в потоке сейчас.
 */
export const ReviewPersonStatus = v.pipe(
  v.picklist([
    'studying',
    'completed_passed',
    'completed_not_passed',
    'dropped',
    'never_started',
  ]),
  v.description('Статус студента в потоке: учится или исход учёбы'),
);

/** Участник отзыва: имя, роль и (у студента) статус. */
const person = (who: string) =>
  v.object({
    name: v.optional(
      v.pipe(v.string(), v.description(`Имя ${who}; нет — профиль не найден`)),
    ),
    role: ReviewSide,
    status: v.optional(ReviewPersonStatus),
  });

/** Момент времени карточки (мс, UTC). */
const moment = (label: string) =>
  v.pipe(v.number(), v.integer(), v.description(label));

/**
 * Повод отзыва — кампания и шапка учёбы: контекст, поток, ментор потока и
 * срок учёбы — со старта потока до итога (открытия кампании). Студент, чей
 * итог открыл кампанию, и его исход не повторяются: он всегда автор или
 * адресат карточки, со статусом (решение Нурболата, 2026-11-27).
 */
const occasion = v.object({
  context: CampaignContextSchema,
  stream: v.optional(
    v.pipe(v.string(), v.description('Название потока; нет — не найден')),
  ),
  streamSilent: silentFlag('какой это поток'),
  mentor: v.optional(
    v.pipe(
      v.string(),
      v.description('Имя ментора потока; нет — профиль не найден'),
    ),
  ),
  studiedFrom: v.optional(
    moment(
      'Начало учёбы — старт потока; нет — поток не найден или итог раньше старта',
    ),
  ),
  settledAt: moment('Итог учёбы субъекта — открытие кампании'),
});

/**
 * Карточка одного отзыва — общая у всех экранов чтения отзывов: что за повод
 * (поток, ментор, срок учёбы), когда, кто кому (имя, роль, статус) и текст.
 * Читатель понимает отзыв без соседних карточек и заголовка экрана.
 */
export const ReviewCard = v.object({
  occasion: v.optional(occasion),
  writtenAt: moment('Время отзыва'),
  author: person('автора'),
  recipient: person('адресата'),
  text: v.pipe(v.string(), v.description('Текст отзыва')),
});

export type ReviewCard = v.InferOutput<typeof ReviewCard>;
export type ReviewPersonStatus = v.InferOutput<typeof ReviewPersonStatus>;
