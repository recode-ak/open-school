import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireErrors } from '../questionnaire.errors';
import { QuestionnaireEvents } from '../questionnaire.events';
import { QuestionnairePolicy } from '../questionnaire.policy';

/** Сохранение прежнего ответа на текущий вопрос без правок. */
export const KeepAnswerUcDef = UseCaseDef.define({
  name: 'keepAnswer',
  label: 'Оставить прежний ответ',
  description:
    'Оставляет запись ответа как есть и переходит к следующему вопросу; в конце маршрута завершает анкету событием completed, если polis закрыл дело. Чужую анкету трогать нельзя, модератору тоже.',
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
    QuestionnaireErrors.NO_ANSWER_TO_KEEP,
  ],
  calls: [CloseAppTaskUcDef],
  emits: [QuestionnaireEvents.completed],
});
