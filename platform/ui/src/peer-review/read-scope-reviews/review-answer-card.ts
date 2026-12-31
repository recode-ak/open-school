import * as v from 'valibot';
import { ReviewSide, reviewCount } from '../shared/review-data';

/**
 * Статус участника отзыва в потоке. У студента, чья учёба кончилась, — её исход, у
 * одногруппника — статус в потоке сейчас.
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

/** Момент времени карточки (мс, UTC). */
const moment = (label: string) =>
  v.pipe(v.number(), v.integer(), v.description(label));

/** Участник отзыва: имя, роль и (у студента) статус. */
const person = (who: string) =>
  v.object({
    name: v.optional(
      v.pipe(v.string(), v.description(`Имя ${who}; нет — профиль не найден`)),
    ),
    role: ReviewSide,
    status: v.optional(ReviewPersonStatus),
  });

/** Повод отзыва и шапка учёбы: круг polis и поток школы. */
const occasion = v.object({
  label: v.pipe(
    v.string(),
    v.description('Повод словами polis: учёба закончена или уход из потока'),
  ),
  stream: v.optional(
    v.pipe(v.string(), v.description('Название потока; нет — не найден')),
  ),
  mentor: v.optional(
    v.pipe(
      v.string(),
      v.description('Имя ментора потока; нет — профиль не найден'),
    ),
  ),
  studiedFrom: v.optional(
    moment(
      'Начало учёбы — старт потока; нет — поток не найден или учёба кончилась раньше старта',
    ),
  ),
  settledAt: v.optional(
    moment(
      'Конец учёбы студента; нет — круг его не несёт, строки об учёбе нет',
    ),
  ),
});

/**
 * Карточка отзыва из круга polis — общая у всех экранов чтения отзывов: повод,
 * поток и срок учёбы, когда написан, кто кому, сколько ответило и текст.
 * Читатель понимает отзыв без соседних карточек и заголовка экрана.
 */
export const ReviewAnswerCard = v.object({
  occasion,
  writtenAt: moment('Когда автор закончил отвечать'),
  author: person('автора'),
  recipient: person('адресата'),
  text: v.pipe(v.string(), v.description('Текст отзыва')),
  asked: reviewCount('Скольких в этом круге спросили об адресате'),
  answered: reviewCount('Сколько из них о нём ответило'),
});

export type ReviewPersonStatus = v.InferOutput<typeof ReviewPersonStatus>;
export type ReviewAnswerCard = v.InferOutput<typeof ReviewAnswerCard>;
