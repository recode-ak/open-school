import { F } from 'dmg-core';
import * as v from 'valibot';
import { StudentOutcomeSchema } from '../shared/campaign-fields';

/**
 * Что школа читает из `refs` своего круга. Кладёт их `ReviewRound`; нет хоть
 * одного — круг собран не им, и это сбой.
 */
export const ReviewRoundRefs = v.object({
  streamId: F.uuid('потока'),
  subjectId: F.uuid('студента, о чьей учёбе круг'),
  subjectOutcome: StudentOutcomeSchema,
});
