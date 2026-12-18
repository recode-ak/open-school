import type { StudentOutcome } from '@o-scl/domain/peer-review/contract';

/** Окно отзывов закрыто: общий текст представлений кампании и ввода. */
export const WINDOW_CLOSED_TEXT = '⌛ Возможность написать отзыв уже закрыта.';

/** Подписи исходов автора-студента (ui-spec S07). */
export const OUTCOME_LABELS: Readonly<Record<StudentOutcome, string>> = {
  completed_passed: 'завершил и прошел',
  completed_not_passed: 'завершил и не прошел',
  dropped: 'забросил',
  never_started: 'не начал',
};

/** Подписи ролей в отзыве. */
export const SIDE_LABELS: Readonly<Record<'mentor' | 'student', string>> = {
  mentor: 'ментор',
  student: 'студент',
};

/** Имени нет в профилях. */
export const UNKNOWN_NAME = 'неизвестно';

/** Кем автор отзыва приходится адресату — в уведомлениях адресату. */
export const RELATION_LABELS = {
  classmate: 'твой соученик',
  student: 'твой студент',
  mentor: 'твой ментор',
} as const;
