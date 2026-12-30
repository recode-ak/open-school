import type { TaskTurns } from '@o-scl/domain/projects/contract';
import { type IsMovedRound, WishModuleDef } from '@o-scl/domain/wish';
import type { Identified } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import type { CourseRoundIdsOf } from './wish/course-round-opening';
import { FulfillWishEr } from './wish/er/fulfill-wish.er';
import { InviteWishersEr } from './wish/er/invite-wishers.er';
import { SettleCourseWishEr } from './wish/er/settle-course-wish.er';
import { WishFromNextChoiceEr } from './wish/er/wish-from-next-choice.er';
import { RemindCourseQuestionnairesJob } from './wish/job/remind-course-questionnaires.job';
import { SyncCourseRoundsJob } from './wish/job/sync-course-rounds.job';
import { AbandonCourseQuestionnaireUc } from './wish/uc/abandon-course-questionnaire.uc';
import { CancelWishUc } from './wish/uc/cancel-wish.uc';
import { CreateCourseWishUc } from './wish/uc/create-course-wish.uc';
import { CreateModuleWishUc } from './wish/uc/create-module-wish.uc';
import { FinishCourseQuestionnaireUc } from './wish/uc/finish-course-questionnaire.uc';
import { GetOpenCourseQuestionnaireUc } from './wish/uc/get-open-course-questionnaire.uc';
import { GetRequestQuestionnaireUc } from './wish/uc/get-request-questionnaire.uc';
import { ListUserWishesUc } from './wish/uc/list-user-wishes.uc';
import type { WishRepo } from './wish/wish.repo';
// gen:defs:imports

/**
 * Резолвер модуля: платформа, фасады зависимостей (`facades` — курсы, потоки и
 * анкеты polis из `dependsOn`; вызываемые UC — в `calls` операций, D-43) и
 * репозиторий желаний.
 */
export type WishDeps = ModuleDeps & {
  readonly wishes: WishRepo;
  /** Очередь концов анкеты — `COURSE_ROUND_TURN`. */
  readonly taskTurns: TaskTurns;
  /** id круга анкеты и его строки: у одной попытки всегда те же. */
  readonly roundIdsOf: CourseRoundIdsOf;
  /** В полисе школы лежат круги анкет. */
  readonly schoolPolisId: string;
  /** О перенесённых анкетах задания молчат. */
  readonly isMovedRound: IsMovedRound;
  // gen:deps
};

/** Карта «Def → класс» модуля wish (API-05). */
export const wishMap = {
  useCases: {
    createCourseWish: CreateCourseWishUc,
    createModuleWish: CreateModuleWishUc,
    cancelWish: CancelWishUc,
    listUserWishes: ListUserWishesUc,
    getRequestQuestionnaire: GetRequestQuestionnaireUc,
    finishCourseQuestionnaire: FinishCourseQuestionnaireUc,
    abandonCourseQuestionnaire: AbandonCourseQuestionnaireUc,
    getOpenCourseQuestionnaire: GetOpenCourseQuestionnaireUc,
    // gen:defs:useCases
  },
  reactions: {
    fulfillWish: FulfillWishEr,
    inviteWishers: InviteWishersEr,
    wishFromNextChoice: WishFromNextChoiceEr,
    settleCourseWish: SettleCourseWishEr,
    // gen:defs:reactions
  },
  jobs: {
    syncCourseRounds: SyncCourseRoundsJob,
    remindCourseQuestionnaires: RemindCourseQuestionnairesJob,
    // gen:defs:jobs
  },
} satisfies ModuleMap<typeof WishModuleDef, WishDeps, Identified>;

/** Модуль wish с зависимостями — для сборки приложения. */
export function createWishModule(deps: WishDeps) {
  return new ModuleFromDef<typeof WishModuleDef, WishDeps, Identified>(
    WishModuleDef,
    wishMap,
    deps,
  );
}
