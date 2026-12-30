import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireErrors } from '../questionnaire.errors';
import { QuestionnairePolicy } from '../questionnaire.policy';

/** Принятие приглашения: приглашённая анкета переходит в работу. */
export const StartByInviteUcDef = UseCaseDef.define({
  name: 'startByInvite',
  label: 'Запустить анкету по приглашению',
  description:
    'Запускает приглашённую анкету; вопрос читается через getRespondentView. События не публикует: started — только при создании.',
  type: 'command',
  aggregate: QuestionnaireArDef,
  callers: ['user'],
  visible: false,
  policy: QuestionnairePolicy.rules.canAccess,
  input: v.object({
    questionnaireId: v.pipe(F.uuid('анкеты'), v.description('Анкета')),
  }),
  output: v.object({}),
  errors: [QuestionnaireErrors.NOT_FOUND, QuestionnaireErrors.NOT_INVITED],
});
