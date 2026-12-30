import { QuestionnaireUiModuleDef } from '@o-scl/ui';
import { ChatViews } from 'dmg-ui/chat-ui';
import { QuestionnaireView } from './fill-questionnaire/questionnaire.view';
import { QuestionnaireContinueView } from './fill-questionnaire/questionnaire-continue.view';
// gen:imports

/** Представления модуля `questionnaire` в канале `chat`. */
export const questionnaireChatViews = ChatViews.of(QuestionnaireUiModuleDef, [
  QuestionnaireView,
  QuestionnaireContinueView,
  // gen:views
]);
