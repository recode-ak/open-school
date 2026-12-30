import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireErrors } from '../questionnaire.errors';
import { QuestionnairePolicy } from '../questionnaire.policy';

/** Возврат респондента к предыдущему вопросу маршрута. */
export const GoBackUcDef = UseCaseDef.define({
  name: 'goBack',
  label: 'Вернуться к предыдущему вопросу анкеты',
  description:
    'Делает текущим предыдущий вопрос маршрута; ответы не меняются, ожидаемое уточнение сбрасывается. Чужую анкету трогать нельзя, модератору тоже.',
  type: 'command',
  aggregate: QuestionnaireArDef,
  callers: ['user'],
  visible: false,
  policy: QuestionnairePolicy.rules.isRespondent,
  input: v.object({
    questionnaireId: v.pipe(F.uuid('анкеты'), v.description('Анкета')),
    questionCode: v.pipe(
      v.string(),
      v.nonEmpty(),
      v.description('Код текущего вопроса; с другим кодом вызов отклоняется'),
    ),
  }),
  output: v.object({}),
  errors: [
    QuestionnaireErrors.NOT_FOUND,
    QuestionnaireErrors.NOT_IN_PROGRESS,
    QuestionnaireErrors.QUESTION_NOT_CURRENT,
    QuestionnaireErrors.NO_PREVIOUS_QUESTION,
  ],
  emits: [],
});
