import { F } from 'dmg-core';
import * as v from 'valibot';
import { StudentOutcomeSchema } from '../shared/campaign-fields';

/**
 * Что школа читает из `refs` своего круга. Кладёт их `ReviewRound`; нет id или
 * исхода — круг собран не им, и это сбой. День окончания учёбы нужен одной строке
 * карточки: не прочёлся — его нет, а отзыв виден.
 *
 * @see ./review-round-refs.test.ts
 */
export const ReviewRoundRefs = v.object({
  streamId: F.uuid('потока'),
  subjectId: F.uuid('студента, о чьей учёбе круг'),
  mentorId: F.uuid('ментора потока'),
  subjectOutcome: StudentOutcomeSchema,
  settledAt: v.fallback(
    v.optional(v.pipe(v.string(), v.regex(/^\d{1,15}$/), v.transform(Number))),
    undefined,
  ),
});
