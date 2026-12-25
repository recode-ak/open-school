import { AgentManifest } from 'dmg-core/agent';
import {
  GetCourseByModuleUcDef,
  GetCourseUcDef,
  GetLessonUcDef,
  GetModulePlaceUcDef,
  GetModuleSnapshotUcDef,
  GetModuleUcDef,
  GetStepsByLessonsUcDef,
  GetStepUcDef,
  ListCoursesUcDef,
  ListModulesUcDef,
} from './course/contract';
import { GetMeUcDef, ListClosedChannelsUcDef } from './member/contract';
import {
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
  GetMyReviewUcDef,
  GetReviewOccasionsUcDef,
  GetWindowMissUcDef,
  ListReviewsAboutUcDef,
  ListScopeFactsUcDef,
  ListScopeReviewsUcDef,
} from './peer-review/contract';
import {
  GetQuestionnairesByUserUcDef,
  GetQuestionnaireUcDef,
  GetRespondentViewUcDef,
} from './questionnaire/contract';
import {
  GetCourseOutcomesUcDef,
  GetCourseUsageUcDef,
  GetEnrollmentAttemptsUcDef,
  GetGroupJoinRequestUcDef,
  GetGroupOutsiderUcDef,
  GetGroupStandingUcDef,
  GetNextStreamNumberUcDef,
  GetStreamLessonStepsUcDef,
  GetStreamMembersUcDef,
  GetStreamProgressUcDef,
  GetStreamStepUcDef,
  GetStreamUcDef,
  GetStudentHistoryUcDef,
  GetStudentIdleUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  GetStudentWaitUcDef,
  GetUserMentoringUcDef,
  GetUserStudyUcDef,
  ListAlumniReviewUcDef,
  ListEnrollmentRequestsUcDef,
  ListGroupOutsidersUcDef,
  ListOwnStudentsUcDef,
  ListStreamCardsUcDef,
  PreviewStreamContentSyncUcDef,
} from './stream/contract';
import { ListMyTasksUcDef } from './task/contract';
import { GetUsersByIdsUcDef } from './user/contract';
import {
  GetRequestQuestionnaireUcDef,
  ListUserWishesUcDef,
} from './wish/contract';

/** Вопросов в день гостю и студенту; день — по поясу школы. */
export const QUESTIONS_PER_DAY = 20;

/**
 * Паспорт агента: какие чтения ему открыты и куда ведут кнопки под ответом.
 * Права у операций свои — агент зовёт их от имени спросившего. Помеченное в
 * агрегате поле модель не видит. Открыты все чтения человека, кроме четырёх:
 * кодовое слово и ссылки в группу — секреты, `listStreams` заменяют карточки.
 */
export const OpenSchoolAgentManifest = AgentManifest.define({
  operations: [
    GetUsersByIdsUcDef,
    ListClosedChannelsUcDef,
    GetMeUcDef,
    GetCourseUcDef,
    ListCoursesUcDef,
    GetCourseByModuleUcDef,
    GetModulePlaceUcDef,
    GetModuleSnapshotUcDef,
    GetModuleUcDef,
    ListModulesUcDef,
    GetLessonUcDef,
    GetStepUcDef,
    GetStepsByLessonsUcDef,
    GetQuestionnaireUcDef,
    GetRespondentViewUcDef,
    GetQuestionnairesByUserUcDef,
    GetStreamUcDef,
    ListStreamCardsUcDef,
    GetStreamMembersUcDef,
    GetStreamProgressUcDef,
    GetStreamStepUcDef,
    GetStreamLessonStepsUcDef,
    PreviewStreamContentSyncUcDef,
    GetCourseUsageUcDef,
    GetCourseOutcomesUcDef,
    GetUserMentoringUcDef,
    ListEnrollmentRequestsUcDef,
    GetStudentProgressUcDef,
    GetStudentHistoryUcDef,
    GetStudentIdleUcDef,
    GetStudentWaitUcDef,
    ListOwnStudentsUcDef,
    GetUserStudyUcDef,
    GetStudentInStreamUcDef,
    GetEnrollmentAttemptsUcDef,
    ListAlumniReviewUcDef,
    GetGroupStandingUcDef,
    GetGroupJoinRequestUcDef,
    GetGroupOutsiderUcDef,
    ListGroupOutsidersUcDef,
    GetNextStreamNumberUcDef,
    ListUserWishesUcDef,
    GetRequestQuestionnaireUcDef,
    GetMyCampaignsUcDef,
    GetCampaignRecipientsUcDef,
    GetReviewOccasionsUcDef,
    GetWindowMissUcDef,
    GetMyReviewUcDef,
    ListReviewsAboutUcDef,
    ListScopeReviewsUcDef,
    ListScopeFactsUcDef,
    ListMyTasksUcDef,
  ],
  places: { study: 'Моя учёба' },
});
