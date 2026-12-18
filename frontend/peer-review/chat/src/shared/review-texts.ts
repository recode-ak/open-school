import type { StudentOutcome } from '@o-scl/domain/peer-review/contract';

/** Окно отзывов закрыто: общий текст представлений кампании и ввода. */
export const WINDOW_CLOSED_TEXT = '⌛ Возможность написать отзыв уже закрыта.';

/**
 * Подписи исходов студента в карточке отзыва — факт, а не приговор (решение
 * Нурболата 2026-12-15, «3. A»). «Не прошёл» — оба итога модуля, «пройден,
 * но не освоен» и «не пройден»: верно для обоих — «не освоен».
 */
export const OUTCOME_LABELS: Readonly<Record<StudentOutcome, string>> = {
  completed_passed: 'модуль пройден',
  completed_not_passed: 'модуль не освоен',
  dropped: 'покинул учёбу',
  never_started: 'не начал учёбу',
};

/** Кто прочтёт отзыв — до отправки, одними словами с прогрессом («видят все в школе»). */
export const READERS_ONE = 'Отзыв видят все в школе — с твоим именем.';

/** Кто прочтёт отзывы студента — окно и хаб. */
export const READERS_MANY = 'Отзывы видят все в школе — с твоим именем.';

/** Кто прочтёт отзыв ментора о подопечном — окно. */
export const READERS_WITH_MENTEE =
  'Отзыв видят все в школе и сам подопечный — с твоим именем.';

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
