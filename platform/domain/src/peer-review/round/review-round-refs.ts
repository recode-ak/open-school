import { MODULE_OUTCOMES } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import * as v from 'valibot';
import {
  StudentLeftBySchema,
  StudentOutcomeSchema,
} from '../shared/campaign-fields';

/**
 * Что школа читает из `refs` своего круга. Кладёт их `ReviewRound`; нет id или
 * исхода — круг собран не им, и это сбой. Прочее уточняет слова: чем кончился
 * модуль, кто закончил учёбу и в какой день. Не прочлось — его нет, а экран
 * открыт.
 *
 * @see ./review-round-refs.test.ts
 */
export const ReviewRoundRefs = v.object({
  streamId: F.uuid('потока'),
  subjectId: F.uuid('студента, о чьей учёбе круг'),
  mentorId: F.uuid('ментора потока'),
  subjectOutcome: StudentOutcomeSchema,
  moduleOutcome: v.fallback(
    v.optional(F.picklist(MODULE_OUTCOMES, 'Чем кончился модуль')),
    undefined,
  ),
  leftBy: v.fallback(v.optional(StudentLeftBySchema), undefined),
  settledAt: v.fallback(
    v.optional(v.pipe(v.string(), v.regex(/^\d{1,15}$/), v.transform(Number))),
    undefined,
  ),
});
