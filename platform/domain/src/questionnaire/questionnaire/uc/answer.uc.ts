import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireErrors } from '../questionnaire.errors';
import { QuestionnaireEvents } from '../questionnaire.events';
import { QuestionnairePolicy } from '../questionnaire.policy';

/** Ответ респондента на текущий вопрос анкеты. */
export const AnswerUcDef = UseCaseDef.define({
  name: 'answer',
  label: 'Ответить на вопрос анкеты',
  description:
    'Записывает ответ на текущий вопрос, заменяя прежний ответ этого вопроса; ответы вопросов, выпавших из маршрута, снимаются. Вариант, требующий уточнения, включает шаг уточнения: на шаге ответ строкой — уточнение к выбору. В конце маршрута завершает анкету событием completed, а перед тем закрывает дело в polis: он молчит — последний ответ не принят, прежние целы. Чужие ответы писать нельзя, модератору тоже.',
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
      v.description('Код вопроса, на который отвечают: должен быть текущим'),
    ),
    answer: v.pipe(
      v.union([v.string(), v.array(v.string())]),
      v.description(
        'Код варианта, массив кодов (несколько) или текст; на шаге уточнения — текст уточнения',
      ),
    ),
  }),
  output: v.object({}),
  errors: [
    QuestionnaireErrors.NOT_FOUND,
    QuestionnaireErrors.NOT_IN_PROGRESS,
    QuestionnaireErrors.QUESTION_NOT_CURRENT,
    QuestionnaireErrors.INVALID_ANSWER,
  ],
  calls: [CloseAppTaskUcDef],
  emits: [QuestionnaireEvents.completed],
});
