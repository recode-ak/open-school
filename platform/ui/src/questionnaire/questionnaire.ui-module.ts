import { UiModuleDef } from 'dmg-ui';
import { FillQuestionnaireStoryDef } from './fill-questionnaire/fill-questionnaire.story';
import { MovedQuestionnaireTaskPlugDef } from './fill-questionnaire/moved-questionnaire-task.plug';
import { QuestionnaireScreenDef } from './fill-questionnaire/questionnaire.screen';
import { QuestionnaireContinueNotificationDef } from './fill-questionnaire/questionnaire-continue.notification';
import { QuestionnaireTaskPlugDef } from './fill-questionnaire/questionnaire-task.plug';
// gen:imports

/** UI-модуль `questionnaire`: его экраны, сторис и уведомления. */
export const QuestionnaireUiModuleDef = UiModuleDef.define({
  name: 'questionnaire',
  label: 'Анкета',
  description:
    'Анкета желающего на курс: приглашение, вопросы, итог, напоминание.',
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
    // gen:notifications
  ],
  plugs: [
    QuestionnaireTaskPlugDef,
    MovedQuestionnaireTaskPlugDef,
    // gen:plugs
  ],
});
