import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnairePoolSchema } from '../question';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { QuestionnaireEvents } from '../questionnaire.events';
import { QuestionnairePolicy } from '../questionnaire.policy';

/** Запуск обычной анкеты за респондента: создаёт её сразу в работе. */
export const StartQuestionnaireUcDef = UseCaseDef.define({
  name: 'startQuestionnaire',
  label: 'Запустить анкету',
  description:
    'Создаёт обычную анкету сразу в работе, публикует started и возвращает её идентификатор. Дело «Закончить анкету» сначала открывается в polis: он молчит — анкета не начата. Вызывается владельцем анкеты (wish) за респондента.',
  type: 'command',
  aggregate: QuestionnaireArDef,
  callers: ['system'],
  policy: QuestionnairePolicy.rules.hasRespondent,
  input: v.object({
    pool: v.pipe(QuestionnairePoolSchema, v.description('Пул вопросов анкеты')),
    ownerInfo: v.pipe(
      v.record(v.string(), v.unknown()),
      v.description(
        'Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету»), прочее модуль не толкует и передаёт как есть',
      ),
    ),
  }),
  output: v.object({
    questionnaireId: v.pipe(
      F.uuid('анкеты'),
      v.description('Созданная анкета'),
    ),
  }),
  errors: [],
  calls: [OpenAppTaskUcDef],
  emits: [QuestionnaireEvents.started],
});
