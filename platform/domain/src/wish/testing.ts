/**
 * Вход `testing` модуля `wish` для тестов вне модуля (TST-07). Здесь —
 * только то, чего нет в контракте (`…/wish/contract`): форма записи
 * желания на диске, её статус, агрегат для подмены статуса в репозитории
 * и пулы анкет: нынешние `coursePools` и прежние `pastCoursePools`.
 */

/** Тесты UC модуля `wish`: пулы анкет по courseId (`course.json`). */
export { default as coursePools } from './wish/pools/course.json';
/**
 * Вопросы курсов на день переноса в polis (2026-12-31): с ними лежат прежние
 * анкеты, законченные и начатые. В работе пул их не берёт.
 */
export { default as pastCoursePools } from './wish/pools/past-course.json';
/** Интеграционные тесты бота: подмена статуса желания в репозитории. */
export { WishAr } from './wish/wish.ar';
/** Миры бота: запись желания на диске (`wish.json`) и её статус. */
export type { WishState, WishStatus } from './wish/wish.state';
