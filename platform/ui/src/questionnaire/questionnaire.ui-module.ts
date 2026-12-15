import { UiModuleDef } from 'dmg-ui';
import { FillQuestionnaireStoryDef } from './fill-questionnaire/fill-questionnaire.story';
import { QuestionnaireScreenDef } from './fill-questionnaire/questionnaire.screen';
import { QuestionnaireContinueNotificationDef } from './fill-questionnaire/questionnaire-continue.notification';
import { QuestionnaireInvitedNotificationDef } from './fill-questionnaire/questionnaire-invited.notification';
import { QuestionnaireTaskPlugDef } from './fill-questionnaire/questionnaire-task.plug';
// gen:imports

/** UI-модуль `questionnaire`: его экраны, сторис и уведомления. */
export const QuestionnaireUiModuleDef = UiModuleDef.define({
  name: 'questionnaire',
  label: 'Анкета',
  description: 'Анкета респондента: приглашение, вопросы, итог, напоминания.',
  screens: [
    QuestionnaireScreenDef,
    // gen:screens
  ],
  stories: [
    FillQuestionnaireStoryDef,
    // gen:stories
  ],
  notifications: [
    QuestionnaireContinueNotificationDef,
    QuestionnaireInvitedNotificationDef,
    // gen:notifications
  ],
  plugs: [
    QuestionnaireTaskPlugDef,
    // gen:plugs
  ],
});
