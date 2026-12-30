import {
  MovedQuestionnaireTaskPlugDef,
  QuestionnaireContinueNotificationDef,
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
    CodeLoader.plug(QuestionnaireTaskPlugDef, async () =>
      (
        await import('./fill-questionnaire/questionnaire-task.pcode')
      ).QuestionnaireTaskPlugCode.ofCourse(),
    ),
    CodeLoader.plug(MovedQuestionnaireTaskPlugDef, async () =>
      (
        await import('./fill-questionnaire/questionnaire-task.pcode')
      ).QuestionnaireTaskPlugCode.ofMoved(),
    ),
    // gen:codes
  ]);
