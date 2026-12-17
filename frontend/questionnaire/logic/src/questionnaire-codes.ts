import {
  QuestionnaireContinueNotificationDef,
  QuestionnaireInvitedNotificationDef,
  QuestionnaireScreenDef,
  QuestionnaireTaskPlugDef,
  QuestionnaireUiModuleDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
// gen:imports

/** Реестр кода модуля `questionnaire`. */
export const questionnaireCodes = (): CodeLoaders =>
  CodeLoaders.of(QuestionnaireUiModuleDef, [
    CodeLoader.screen(
      QuestionnaireScreenDef,
      async () =>
        new (
          await import('./fill-questionnaire/questionnaire.scode')
        ).QuestionnaireScreenCode(),
    ),
    CodeLoader.notification(
      QuestionnaireContinueNotificationDef,
      async () =>
        new (
          await import('./fill-questionnaire/questionnaire-continue.ncode')
        ).QuestionnaireContinueNotificationCode(),
    ),
    CodeLoader.notification(
      QuestionnaireInvitedNotificationDef,
      async () =>
        new (
          await import('./fill-questionnaire/questionnaire-invited.ncode')
        ).QuestionnaireInvitedNotificationCode(),
    ),
    CodeLoader.plug(
      QuestionnaireTaskPlugDef,
      async () =>
        new (
          await import('./fill-questionnaire/questionnaire-task.pcode')
        ).QuestionnaireTaskPlugCode(),
    ),
    // gen:codes
  ]);
