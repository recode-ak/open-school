import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import { QuestionnairesModuleDef } from '@o-scl/domain/questionnaires/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { ModuleDef } from 'dmg-core';
import { AbandonWishErDef } from './wish/er/abandon-wish.er';
import { ConfirmWishErDef } from './wish/er/confirm-wish.er';
import { FulfillWishErDef } from './wish/er/fulfill-wish.er';
import { InviteWishersErDef } from './wish/er/invite-wishers.er';
import { WishFromNextChoiceErDef } from './wish/er/wish-from-next-choice.er';
import { CancelWishUcDef } from './wish/uc/cancel-wish.uc';
import { CreateCourseWishUcDef } from './wish/uc/create-course-wish.uc';
import { CreateModuleWishUcDef } from './wish/uc/create-module-wish.uc';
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
    // gen:defs:useCases
  ],
  reactions: [
    FulfillWishErDef,
    ConfirmWishErDef,
    AbandonWishErDef,
    InviteWishersErDef,
    WishFromNextChoiceErDef,
    // gen:defs:reactions
  ],
  jobs: [
    // gen:defs:jobs
  ],
});
