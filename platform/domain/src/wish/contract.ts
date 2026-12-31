/**
 * Контракт модуля wish: паспорт модуля, Def UC и реакций, события и ошибки;
 * Ar, Policy и DQS — по нужде зависимых (D-45, D-69).
 */

/** Кто: экран анкеты в заявке. Зачем: ответ подписями. */
export { AnsweredQuestionVo } from './round/course-answers.types';
/** Кто: карточки «На мне», сборка модуля задач. Зачем: виды дел анкеты и их `refs`. */
export {
  COURSE_QUESTIONNAIRE_QUIET_TASK_KINDS,
  COURSE_QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS,
  COURSE_QUESTIONNAIRE_TASK_KINDS,
  CourseQuestionnaireTaskRefs,
} from './round/course-questionnaire-tasks.const';
/** Кто: `scripts/rounds-move.ts`. Зачем: перенесённая анкета — тем же кругом, что и новая. */
export { CourseRound } from './round/course-round';
/** Кто: экран анкеты курса, скрипт переноса. Зачем: в какую часть листа ответ. */
export { COURSE_ROUND_PART } from './round/course-round.const';
/** Кто: `scripts/rounds-move.ts back`. Зачем: чем кончился круг, которого ждёт желание. */
export { CourseRoundDqs } from './round/course-round.dqs';
export type { CourseRoundRef } from './round/course-round.types';
/** Кто: процесс «Путь студента». Зачем: реакции желаний на его этапах (ARC-04). */
export { FulfillWishErDef } from './wish/er/fulfill-wish.er';
export { InviteWishersErDef } from './wish/er/invite-wishers.er';
export { SettleCourseWishErDef } from './wish/er/settle-course-wish.er';
export { WishFromNextChoiceErDef } from './wish/er/wish-from-next-choice.er';
/** Кто: процесс «Анкета курса», тесты сборки. Зачем: задания анкеты курса. */
export { RemindCourseQuestionnairesJobDef } from './wish/job/remind-course-questionnaires.job';
export { SyncCourseRoundsJobDef } from './wish/job/sync-course-rounds.job';
/**
 * Кто: экран анкеты курса; тесты `scripts/rounds-move`. Зачем: слова до первого
 * вопроса и после «Готово»; вопросы курсов — в образец файла переноса.
 */
export { findCoursePool } from './wish/pools/course-pool';
/** Кто: экран анкеты курса, `dmg-core call`. Зачем: «Прервать». */
export { AbandonCourseQuestionnaireUcDef } from './wish/uc/abandon-course-questionnaire.uc';
/** Кто: stories бота (каталог курсов), `dmg-core call`. Зачем: отмена желания. */
export { CancelWishUcDef } from './wish/uc/cancel-wish.uc';
/** Кто: stories бота, `dmg-core call`. Зачем: фиксация желания пройти курс. */
export { CreateCourseWishUcDef } from './wish/uc/create-course-wish.uc';
/** Кто: stories бота, `dmg-core call`. Зачем: фиксация желания пройти модуль. */
export { CreateModuleWishUcDef } from './wish/uc/create-module-wish.uc';
/** Кто: экран анкеты курса, `dmg-core call`. Зачем: «Готово». */
export { FinishCourseQuestionnaireUcDef } from './wish/uc/finish-course-questionnaire.uc';
/** Кто: экран курса, `dmg-core call`. Зачем: «Продолжить». */
export { GetOpenCourseQuestionnaireUcDef } from './wish/uc/get-open-course-questionnaire.uc';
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
