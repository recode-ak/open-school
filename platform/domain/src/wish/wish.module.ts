import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import { QuestionnairesModuleDef } from '@o-scl/domain/questionnaires/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { TaskModuleDef } from '@o-scl/domain/task/contract';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { ModuleDef } from 'dmg-core';
import { AbandonWishErDef } from './wish/er/abandon-wish.er';
import { ConfirmWishErDef } from './wish/er/confirm-wish.er';
import { FulfillWishErDef } from './wish/er/fulfill-wish.er';
import { InviteWishersErDef } from './wish/er/invite-wishers.er';
import { SettleCourseWishErDef } from './wish/er/settle-course-wish.er';
import { WishFromNextChoiceErDef } from './wish/er/wish-from-next-choice.er';
import { RemindCourseQuestionnairesJobDef } from './wish/job/remind-course-questionnaires.job';
import { SyncCourseRoundsJobDef } from './wish/job/sync-course-rounds.job';
import { AbandonCourseQuestionnaireUcDef } from './wish/uc/abandon-course-questionnaire.uc';
import { CancelWishUcDef } from './wish/uc/cancel-wish.uc';
import { CreateCourseWishUcDef } from './wish/uc/create-course-wish.uc';
import { CreateModuleWishUcDef } from './wish/uc/create-module-wish.uc';
import { FinishCourseQuestionnaireUcDef } from './wish/uc/finish-course-questionnaire.uc';
import { GetOpenCourseQuestionnaireUcDef } from './wish/uc/get-open-course-questionnaire.uc';
import { GetRequestQuestionnaireUcDef } from './wish/uc/get-request-questionnaire.uc';
import { ListUserWishesUcDef } from './wish/uc/list-user-wishes.uc';
import { WishArDef } from './wish/wish.ar';
// gen:defs:imports

/** Паспорт модуля желаний. */
export const WishModuleDef = ModuleDef.define({
  name: 'wish',
  label: 'Желания',
  description:
    'Желания пользователей пройти курс или модуль: фиксация сразу или после анкеты, отмена и реализация зачислением на поток.',
  dependsOn: [
    UserModuleDef,
    CourseModuleDef,
    QuestionnaireModuleDef,
    QuestionnairesModuleDef,
    StreamModuleDef,
    ProjectsModuleDef,
    TaskModuleDef,
  ],
  aggregates: [
    WishArDef,
    // gen:defs:aggregates
  ],
  useCases: [
    CreateCourseWishUcDef,
    CreateModuleWishUcDef,
    CancelWishUcDef,
    ListUserWishesUcDef,
    GetRequestQuestionnaireUcDef,
    FinishCourseQuestionnaireUcDef,
    AbandonCourseQuestionnaireUcDef,
    GetOpenCourseQuestionnaireUcDef,
    // gen:defs:useCases
  ],
  reactions: [
    FulfillWishErDef,
    ConfirmWishErDef,
    AbandonWishErDef,
    InviteWishersErDef,
    WishFromNextChoiceErDef,
    SettleCourseWishErDef,
    // gen:defs:reactions
  ],
  jobs: [
    SyncCourseRoundsJobDef,
    RemindCourseQuestionnairesJobDef,
    // gen:defs:jobs
  ],
});
