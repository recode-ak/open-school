import { F } from 'dmg-core';
import * as v from 'valibot';
import { StudentOutcomeSchema } from '../shared/campaign-fields';
import { REVIEW_ROUND_PARTS } from './review-round.const';

const { student, mentor, classmates } = REVIEW_ROUND_PARTS;

/** Кем адресат приходится автору: коды меток, с которыми круг уходит в polis. */
export const REVIEW_AS_CODES = [
  student.as.code,
  mentor.as.code,
  classmates.as.code,
] as const;

export const ReviewAsSchema = F.picklist(
  REVIEW_AS_CODES,
  'Кем адресат приходится автору: студент — отзыв написал ментор, ментор — написал студент, соученик — написал студент того же потока',
);

/** Отзыв из закрытого круга — словами школы. */
export const SchoolReviewVo = v.object({
  streamId: F.uuid('потока'),
  streamTitle: v.pipe(v.string(), v.description('Название потока')),
  occasion: v.pipe(
    v.string(),
    v.description('Повод: учёба закончена или уход из потока'),
  ),
  subjectId: F.uuid('студента, о чьей учёбе круг'),
  subjectOutcome: StudentOutcomeSchema,
  personId: F.uuid('адресата'),
  as: ReviewAsSchema,
  authorId: v.pipe(
    v.optional(F.uuid('автора')),
    v.description('Автор; нет — такого человека больше нет'),
  ),
  text: v.pipe(
    v.optional(v.string()),
    v.description('Отзыв целиком; нет — автор его снял, день — в takenBackAt'),
  ),
  writtenAt: F.timestamp(
    'когда автор написал этот текст, а не когда нажал «Готово»; у снятого — день последнего прежнего',
  ),
  takenBackAt: v.pipe(
    v.optional(F.timestamp('когда автор снял отзыв')),
    v.description('Когда автор снял отзыв; нет — отзыв стоит'),
  ),
  asked: F.int('Скольких в этом круге спросили об адресате'),
  answered: F.int(
    'Сколько из них написали о нём в срок; снявшие отзыв потом — тоже, а написавшие позже сюда не входят',
  ),
});

export type SchoolReview = v.InferOutput<typeof SchoolReviewVo>;

/** Какую страницу отдать. */
export const ReviewsOffset = v.pipe(
  v.optional(v.pipe(F.int('Сколько отзывов пропустить'), v.minValue(0))),
  v.description('С какого отзыва: next прошлого ответа; нет — с начала'),
);

/** Страница отзывов. */
export const SchoolReviewsVo = v.object({
  reviews: v.pipe(v.array(SchoolReviewVo), v.description('Новые сверху')),
  total: F.int('Сколько отзывов всего, на всех страницах; снятые — тоже'),
  next: v.pipe(
    v.optional(F.int('С чего продолжить')),
    v.description('offset следующей страницы; нет — это последняя'),
  ),
  skipped: F.int(
    'Сколько самых давних потоков или записавшихся не просмотрено: ищем в ста. 0 — ответ полный, иначе скажи об этом',
  ),
});

export type SchoolReviews = v.InferOutput<typeof SchoolReviewsVo>;
