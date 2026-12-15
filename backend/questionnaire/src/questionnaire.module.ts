import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire';
import type { UserAr } from '@o-scl/domain/user/contract';
import type { ReadonlyAr } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import { CloseQuestionnaireTaskEr } from './questionnaire/er/close-questionnaire-task.er';
import { OpenQuestionnaireTaskEr } from './questionnaire/er/open-questionnaire-task.er';
import { RemindIdleQuestionnairesJob } from './questionnaire/job/remind-idle-questionnaires.job';
import { SyncQuestionnaireTasksJob } from './questionnaire/job/sync-questionnaire-tasks.job';
import type { QuestionnaireRepo } from './questionnaire/questionnaire.repo';
import { AbandonUc } from './questionnaire/uc/abandon.uc';
import { AnswerUc } from './questionnaire/uc/answer.uc';
import { DeclineInviteUc } from './questionnaire/uc/decline-invite.uc';
import { GetCourseAnswersUc } from './questionnaire/uc/get-course-answers.uc';
import { GetQuestionnaireUc } from './questionnaire/uc/get-questionnaire.uc';
import { GetQuestionnairesByUserUc } from './questionnaire/uc/get-questionnaires-by-user.uc';
import { GetRespondentViewUc } from './questionnaire/uc/get-respondent-view.uc';
import { GoBackUc } from './questionnaire/uc/go-back.uc';
import { KeepAnswerUc } from './questionnaire/uc/keep-answer.uc';
import { SendLikertInviteUc } from './questionnaire/uc/send-likert-invite.uc';
import { SkipClarificationUc } from './questionnaire/uc/skip-clarification.uc';
import { StartByInviteUc } from './questionnaire/uc/start-by-invite.uc';
import { StartQuestionnaireUc } from './questionnaire/uc/start-questionnaire.uc';

/** Субъект анкеты: права спрашиваются у `UserAr` (`QuestionnairePolicy`). */
export type QuestionnaireUser = ReadonlyAr<UserAr>;

/** Резолвер модуля анкет: платформа и репозиторий анкет. */
export type QuestionnaireDeps = ModuleDeps & {
  readonly questionnaires: QuestionnaireRepo;
};

/**
 * Карта «Def → класс» модуля анкет (API-05); реакции и сверка — дело
 * «Завершить анкету» в модуле задач, обход — напоминания о незавершённых.
 */
export const questionnaireMap = {
  useCases: {
    startQuestionnaire: StartQuestionnaireUc,
    sendLikertInvite: SendLikertInviteUc,
    startByInvite: StartByInviteUc,
    declineInvite: DeclineInviteUc,
    abandon: AbandonUc,
    answer: AnswerUc,
    goBack: GoBackUc,
    skipClarification: SkipClarificationUc,
    keepAnswer: KeepAnswerUc,
    getQuestionnaire: GetQuestionnaireUc,
    getRespondentView: GetRespondentViewUc,
    getQuestionnairesByUser: GetQuestionnairesByUserUc,
    getCourseAnswers: GetCourseAnswersUc,
  },
  reactions: {
    openQuestionnaireTask: OpenQuestionnaireTaskEr,
    closeQuestionnaireTask: CloseQuestionnaireTaskEr,
  },
  jobs: {
    remindIdleQuestionnaires: RemindIdleQuestionnairesJob,
    syncQuestionnaireTasks: SyncQuestionnaireTasksJob,
  },
} satisfies ModuleMap<
  typeof QuestionnaireModuleDef,
  QuestionnaireDeps,
  QuestionnaireUser
>;

/** Модуль анкет: анкета на своём репозитории, запуск — по вызову владельца. */
export function createQuestionnaireModule(deps: QuestionnaireDeps) {
  return new ModuleFromDef<
    typeof QuestionnaireModuleDef,
    QuestionnaireDeps,
    QuestionnaireUser
  >(QuestionnaireModuleDef, questionnaireMap, deps);
}
