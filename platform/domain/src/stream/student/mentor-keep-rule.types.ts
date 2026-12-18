import type { ErrorOf } from 'dmg-core';
import type { StudentErrors } from './student.errors';

/** Отказы «Напомнить позже» по порядку (`MentorKeepRule.keepRefusal`). */
export type KeepError =
  | ErrorOf<typeof StudentErrors.NOT_STUDYING>
  | ErrorOf<typeof StudentErrors.AWAITS_OUTCOME>
  | ErrorOf<typeof StudentErrors.ON_PAUSE>
  | ErrorOf<typeof StudentErrors.IDLE_RESUMED>
  | ErrorOf<typeof StudentErrors.ALREADY_KEPT>;
