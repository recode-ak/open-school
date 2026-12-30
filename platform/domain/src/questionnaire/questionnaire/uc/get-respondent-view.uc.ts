import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireErrors } from '../questionnaire.errors';
import { QuestionnairePolicy } from '../questionnaire.policy';
import { RespondentViewSchema } from '../questionnaire.types';

/** Анкета глазами респондента: приглашение, текущий вопрос или завершение. */
export const GetRespondentViewUcDef = UseCaseDef.define({
  name: 'getRespondentView',
  label: 'Получить анкету для респондента',
  description:
    'Возвращает то, что видит респондент: приглашение, текущий вопрос с прогрессом, его прежним ответом и признаками уточнения и возврата, или завершение. Ответов на другие вопросы и данных владельца нет.',
  type: 'query',
  aggregate: QuestionnaireArDef,
  callers: ['user'],
  visible: false,
  policy: QuestionnairePolicy.rules.canAccess,
  input: v.object({
    questionnaireId: v.pipe(F.uuid('анкеты'), v.description('Анкета')),
  }),
  output: RespondentViewSchema,
  errors: [QuestionnaireErrors.NOT_FOUND],
});
