import { COURSE_QUESTIONNAIRE_TASK_KINDS } from '@o-scl/domain/wish/contract';
import { PlugDef } from 'dmg-ui';
import { QUESTIONNAIRE_TASK_CARD } from './questionnaire-task.plug';

/**
 * Карточка начатой анкеты у анкет, перенесённых в polis: имя прежнее, поэтому
 * кнопки в старых сообщениях живы.
 */
export const MovedQuestionnaireTaskPlugDef = PlugDef.define({
  name: 'questionnaireTask',
  label: 'Начатая анкета, перенесённая',
  description:
    'Задача «На мне» об анкете, начатой до переноса в polis: продолжить или прервать.',
  key: COURSE_QUESTIONNAIRE_TASK_KINDS.moved,
  ...QUESTIONNAIRE_TASK_CARD,
});
