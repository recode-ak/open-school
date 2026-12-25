import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { QuestionnaireEvents } from '../questionnaire.events';

/**
 * Анкета завершена или прервана — задача «Завершить анкету» уходит из «Моих
 * задач» респондента: завершена — «решено», прервана — «отменено».
 */
export const CloseQuestionnaireTaskErDef = EventReactionDef.define({
  name: 'closeQuestionnaireTask',
  label: 'Закрыть задачу «Завершить анкету»',
  description:
    'Когда анкету завершили или прервали — где угодно: на карточке задачи, в самой анкете, по ссылке напоминания, — задача «Завершить анкету» уходит из «Моих задач» её респондента: завершённая — с исходом «решено», прерванная — «отменено».',
  on: [QuestionnaireEvents.completed, QuestionnaireEvents.abandoned],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
