import { UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { LikertQuestionPoolSchema } from '../likert/likert-question';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireEvents } from '../questionnaire.events';
import { QuestionnairePolicy } from '../questionnaire.policy';

/** Приглашение на likert-анкету: создаёт анкету в статусе invited. */
export const SendLikertInviteUcDef = UseCaseDef.define({
  name: 'sendLikertInvite',
  label: 'Пригласить на likert-анкету',
  description:
    'Создаёт likert-анкету в статусе invited и публикует invited. Респондент принимает приглашение или отказывается.',
  type: 'command',
  aggregate: QuestionnaireArDef,
  callers: ['system'],
  policy: QuestionnairePolicy.rules.hasRespondent,
  input: v.object({
    pool: v.pipe(
      LikertQuestionPoolSchema,
      v.description('Пул likert-вопросов анкеты'),
    ),
    ownerInfo: v.pipe(
      v.record(v.string(), v.unknown()),
      v.description(
        'Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету»), прочее модуль не толкует и передаёт как есть',
      ),
    ),
  }),
  output: v.object({}),
  errors: [],
  emits: [QuestionnaireEvents.invited],
});
