/**
 * Контракт модуля wish: паспорт модуля, Def UC и реакций, события и ошибки;
 * Ar, Policy и DQS — по нужде зависимых (D-45, D-69).
 */

/** Кто: `scripts/rounds-move.ts`. Зачем: перенесённая анкета — тем же кругом, что и новая. */
export { CourseRound } from './round/course-round';
export { COURSE_ROUND_PART } from './round/course-round.const';
/** Кто: процесс «Путь студента». Зачем: реакции желаний на его этапах (ARC-04). */
export { AbandonWishErDef } from './wish/er/abandon-wish.er';
export { ConfirmWishErDef } from './wish/er/confirm-wish.er';
export { FulfillWishErDef } from './wish/er/fulfill-wish.er';
export { InviteWishersErDef } from './wish/er/invite-wishers.er';
export { WishFromNextChoiceErDef } from './wish/er/wish-from-next-choice.er';
/** Кто: тесты `scripts/rounds-move`. Зачем: вопросы курсов — в образец файла переноса. */
export { findCoursePool } from './wish/pools/course-pool';
/** Кто: stories бота (каталог курсов), `dmg-core call`. Зачем: отмена желания. */
export { CancelWishUcDef } from './wish/uc/cancel-wish.uc';
/** Кто: stories бота, `dmg-core call`. Зачем: фиксация желания пройти курс. */
export { CreateCourseWishUcDef } from './wish/uc/create-course-wish.uc';
/** Кто: stories бота, `dmg-core call`. Зачем: фиксация желания пройти модуль. */
export { CreateModuleWishUcDef } from './wish/uc/create-module-wish.uc';
/** Кто: вклад и экран заявки UI потоков. Зачем: ментор читает анкету подавшего заявку. */
export { GetRequestQuestionnaireUcDef } from './wish/uc/get-request-questionnaire.uc';
/** Кто: stories бота, `dmg-core call`. Зачем: список желаний пользователя. */
export { ListUserWishesUcDef } from './wish/uc/list-user-wishes.uc';
/**
 * Агрегат желания и выбор из загруженных: каталог курсов бота восстанавливает
 * `ReadonlyAr<WishAr>` из выхода `listUserWishes` (D-69) и выбирает текущее
 * желание на курс `WishSelectionDqs.current` (D-72).
 */
export { WishAr } from './wish/wish.ar';
export { WishErrors } from './wish/wish.errors';
export { WishEvents } from './wish/wish.events';
/** Кто: сборка приложения (`dmg-core call`) и `dependsOn` других модулей. Зачем: паспорт модуля. */
export { WishModuleDef } from './wish.module';
export { WishSelectionDqs } from './wish-selection.dqs';
