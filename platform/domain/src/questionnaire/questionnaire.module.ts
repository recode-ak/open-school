import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { TaskModuleDef } from '@o-scl/domain/task/contract';
import { ModuleDef } from 'dmg-core';
import { CloseQuestionnaireTaskErDef } from './questionnaire/er/close-questionnaire-task.er';
import { OpenQuestionnaireTaskErDef } from './questionnaire/er/open-questionnaire-task.er';
import { RemindIdleQuestionnairesJobDef } from './questionnaire/job/remind-idle-questionnaires.job';
import { SyncQuestionnaireTasksJobDef } from './questionnaire/job/sync-questionnaire-tasks.job';
import { QuestionnaireArDef } from './questionnaire/questionnaire.ar';
import { AbandonUcDef } from './questionnaire/uc/abandon.uc';
import { AnswerUcDef } from './questionnaire/uc/answer.uc';
import { DeclineInviteUcDef } from './questionnaire/uc/decline-invite.uc';
import { GetCourseAnswersUcDef } from './questionnaire/uc/get-course-answers.uc';
import { GetQuestionnaireUcDef } from './questionnaire/uc/get-questionnaire.uc';
import { GetQuestionnairesByUserUcDef } from './questionnaire/uc/get-questionnaires-by-user.uc';
import { GetRespondentViewUcDef } from './questionnaire/uc/get-respondent-view.uc';
import { GoBackUcDef } from './questionnaire/uc/go-back.uc';
import { KeepAnswerUcDef } from './questionnaire/uc/keep-answer.uc';
import { SendLikertInviteUcDef } from './questionnaire/uc/send-likert-invite.uc';
import { SkipClarificationUcDef } from './questionnaire/uc/skip-clarification.uc';
import { StartByInviteUcDef } from './questionnaire/uc/start-by-invite.uc';
import { StartQuestionnaireUcDef } from './questionnaire/uc/start-questionnaire.uc';

/**
 * Паспорт модуля анкет: агрегат, 13 UC, напоминания о незавершённых анкетах, две реакции
 * и сверка задачи «Завершить анкету» в модуле задач (владелец вида, D-OS-19).
 */
export const QuestionnaireModuleDef = ModuleDef.define({
  name: 'questionnaire',
  label: 'Анкеты',
  description: 'Анкеты респондентов: запуск, заполнение, завершение.',
  dependsOn: [MemberModuleDef, TaskModuleDef],
  aggregates: [QuestionnaireArDef],
  useCases: [
    StartQuestionnaireUcDef,
    SendLikertInviteUcDef,
    StartByInviteUcDef,
    DeclineInviteUcDef,
    AnswerUcDef,
    AbandonUcDef,
    GetQuestionnaireUcDef,
    GetRespondentViewUcDef,
    GetQuestionnairesByUserUcDef,
    GetCourseAnswersUcDef,
    GoBackUcDef,
    SkipClarificationUcDef,
    KeepAnswerUcDef,
  ],
  reactions: [OpenQuestionnaireTaskErDef, CloseQuestionnaireTaskErDef],
  jobs: [RemindIdleQuestionnairesJobDef, SyncQuestionnaireTasksJobDef],
});
