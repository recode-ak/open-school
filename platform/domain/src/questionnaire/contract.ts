/**
 * Контракт модуля questionnaire для других модулей и входных адаптеров
 * (D-42, D-45): паспорт модуля, 13 UC, два Job (напоминания и сверка задач), две
 * реакции, события, ошибки, ответ респондента и вид задачи «Завершить
 * анкету» со схемой `refs`. Конверт задачи (`QuestionnaireCompleteTask`) —
 * знание своего бэка, в `index.ts` модуля.
 */

export { CloseQuestionnaireTaskErDef } from './questionnaire/er/close-questionnaire-task.er';
export { OpenQuestionnaireTaskErDef } from './questionnaire/er/open-questionnaire-task.er';
export {
  INTERVAL_MS,
  INVITE_AFTER_HOURS,
  INVITE_AFTER_IDLE_MS,
  REINVITE_AFTER_DAYS,
  REINVITE_AFTER_IDLE_MS,
  RemindIdleQuestionnairesJobDef,
} from './questionnaire/job/remind-idle-questionnaires.job';
export {
  SYNC_INTERVAL_MS,
  SyncQuestionnaireTasksJobDef,
} from './questionnaire/job/sync-questionnaire-tasks.job';
export {
  type LikertQuestionPool,
  LikertQuestionPoolSchema,
} from './questionnaire/likert/likert-question';
export type { QuestionnairePool } from './questionnaire/question';
export {
  type Question,
  QuestionnairePoolSchema,
} from './questionnaire/question';
export { QuestionnaireErrors } from './questionnaire/questionnaire.errors';
export { QuestionnaireEvents } from './questionnaire/questionnaire.events';
export { QuestionnaireView } from './questionnaire/questionnaire.state';
export {
  AnsweredQuestionVo,
  CourseAnswersView,
  type RespondentQuestion,
  RespondentQuestionSchema,
  type RespondentView,
  RespondentViewSchema,
} from './questionnaire/questionnaire.types';
export { AbandonUcDef } from './questionnaire/uc/abandon.uc';
export { AnswerUcDef } from './questionnaire/uc/answer.uc';
export { DeclineInviteUcDef } from './questionnaire/uc/decline-invite.uc';
export { GetCourseAnswersUcDef } from './questionnaire/uc/get-course-answers.uc';
export { GetQuestionnaireUcDef } from './questionnaire/uc/get-questionnaire.uc';
export { GetQuestionnairesByUserUcDef } from './questionnaire/uc/get-questionnaires-by-user.uc';
export { GetRespondentViewUcDef } from './questionnaire/uc/get-respondent-view.uc';
export { GoBackUcDef } from './questionnaire/uc/go-back.uc';
export { KeepAnswerUcDef } from './questionnaire/uc/keep-answer.uc';
export { SendLikertInviteUcDef } from './questionnaire/uc/send-likert-invite.uc';
export { SkipClarificationUcDef } from './questionnaire/uc/skip-clarification.uc';
export { StartByInviteUcDef } from './questionnaire/uc/start-by-invite.uc';
export { StartQuestionnaireUcDef } from './questionnaire/uc/start-questionnaire.uc';
export { QuestionnaireModuleDef } from './questionnaire.module';
/**
 * Кто: UI «Мои задачи» (карточка вида), реакции задач анкет; сборка
 * приложения — зависимость модуля задач `selfTouchedKinds`.
 * Зачем: вид задачи анкет и форма её `refs`; виды со своей цепочкой касаний
 * не входят в утреннюю сводку.
 */
export {
  QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS,
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireTaskRefs,
} from './questionnaire-tasks.const';
export type { QuestionnaireCompleteRefs } from './questionnaire-tasks.types';
