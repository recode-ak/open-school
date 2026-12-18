import type { ErrorOf } from 'dmg-core';
import type { StudentErrors } from './student.errors';
import type { StudentState } from './student.state';

/** Поля записи, которые читает правило «Напомнить позже» (`MentorKeepRule`). */
export type KeepRecord = Pick<StudentState, 'status' | 'pauses'>;

/** Отказы «Напомнить позже» по порядку (`MentorKeepRule.keepRefusal`). */
export type KeepError =
  | ErrorOf<typeof StudentErrors.NOT_STUDYING>
  | ErrorOf<typeof StudentErrors.AWAITS_OUTCOME>
  | ErrorOf<typeof StudentErrors.ON_PAUSE>
  | ErrorOf<typeof StudentErrors.IDLE_RESUMED>
  | ErrorOf<typeof StudentErrors.ALREADY_KEPT>;
