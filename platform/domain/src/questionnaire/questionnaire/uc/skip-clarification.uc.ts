import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireErrors } from '../questionnaire.errors';
import { QuestionnaireEvents } from '../questionnaire.events';
import { QuestionnairePolicy } from '../questionnaire.policy';

/** Отказ респондента от уточнения к выбранному варианту. */
export const SkipClarificationUcDef = UseCaseDef.define({
  name: 'skipClarification',
  label: 'Пропустить уточнение к ответу',
  description:
    'Снимает шаг уточнения без текста и переходит к следующему вопросу; на последнем завершает анкету событием completed, если polis закрыл дело. Чужую анкету трогать нельзя, модератору тоже.',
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
    QuestionnaireErrors.CLARIFICATION_NOT_PENDING,
  ],
  calls: [CloseAppTaskUcDef],
  emits: [QuestionnaireEvents.completed],
});
