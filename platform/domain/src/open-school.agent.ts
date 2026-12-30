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
  GetGroupInviteUcDef,
  GetGroupJoinRequestUcDef,
  GetGroupOutsiderUcDef,
  GetGroupRequestLinkUcDef,
  GetGroupStandingUcDef,
  GetNextStreamNumberUcDef,
  GetStreamEnrollmentKeyUcDef,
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
 * Права у операций свои — агент зовёт их от имени спросившего. Помеченное поле
 * ответа модель не видит. Открыты все чтения человека, кроме `listStreams` —
 * его ответ слишком велик, те же потоки отдают карточки — и чтений `polis`,
 * `projects`, `reports` (с `getCompletionHolds`, читающим их) и
 * `questionnaires` (с `getOpenCourseQuestionnaire`): о потоках отвечает школа,
 * а в polis есть и чужие компании.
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
    GetStreamEnrollmentKeyUcDef,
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
    GetGroupInviteUcDef,
    GetGroupRequestLinkUcDef,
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
  // Строка места — слова для модели; подпись кнопки — в `OpenSchoolAgentUi`.
  places: {
    tasks: 'Задачи, которые ждут спросившего',
    study: 'Учёба спросившего: шаг, занятие, пауза',
    streams: 'Потоки, которые он ведёт, — только ментору',
    courses: 'Каталог курсов, потоки и запись',
    profile: 'Профиль спросившего: имя, часовой пояс, отзывы о нём',
    about: 'Как работает агент: что читает, куда уходят вопросы, предел в день',
  },
});
