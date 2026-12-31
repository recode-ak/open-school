import { F } from 'dmg-core';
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

/** Своё слово адресата: оно одно на все отзывы окна о нём. */
const ownWord = v.pipe(
  v.object({
    text: v.optional(
      v.pipe(v.string(), v.description('Текст слова; нет — снято')),
    ),
    at: moment('День нынешнего слова, а у снятого — день снятия'),
    isRevised: v.pipe(v.boolean(), v.description('Слово исправляли')),
  }),
  v.description('Своё слово адресата рядом с отзывом; нет — не писал'),
);

/** Где отзыв лежит в polis: по этим полям открывают прежний текст и своё слово. */
const address = v.pipe(
  v.object({
    roundId: F.uuid('круга в polis'),
    askedId: F.uuid('строки спрошенного: чей отзыв'),
    personId: F.uuid('того, о ком отзыв'),
  }),
  v.description('Адрес отзыва в polis'),
);

/**
 * Карточка отзыва из круга polis — общая у всех экранов чтения отзывов: повод,
 * поток и срок учёбы, когда написан, изменён или снят, кто кому, сколько ответило,
 * текст и своё слово адресата.
 * Читатель понимает отзыв без соседних карточек и заголовка экрана.
 */
export const ReviewAnswerCard = v.object({
  occasion,
  writtenAt: moment(
    'День, когда отзыв написан впервые, а не день «Готово»; правка и снятие его не меняют',
  ),
  revisedAt: v.optional(
    moment('День нынешнего текста, если его исправили; нет — первый'),
  ),
  takenBackAt: v.optional(
    moment('День, когда автор снял отзыв; нет — отзыв стоит'),
  ),
  author: person('автора'),
  recipient: person('адресата'),
  text: v.optional(
    v.pipe(v.string(), v.description('Текст отзыва; нет — снят')),
  ),
  ownWord: v.optional(ownWord),
  address,
  hasPast: v.pipe(
    v.boolean(),
    v.description('У отзыва или своего слова рядом есть прежний текст'),
  ),
  isAboutMe: v.pipe(
    v.boolean(),
    v.description('Смотрящий — тот, о ком отзыв, а написал другой'),
  ),
  isMine: v.pipe(v.boolean(), v.description('Смотрящий — автор отзыва')),
  asked: reviewCount('Скольких в этом круге спросили об адресате'),
  answered: reviewCount(
    'Сколько из них ответило о нём в срок; написавшие позже сюда не входят',
  ),
});

export type ReviewPersonStatus = v.InferOutput<typeof ReviewPersonStatus>;
export type ReviewAnswerCard = v.InferOutput<typeof ReviewAnswerCard>;
