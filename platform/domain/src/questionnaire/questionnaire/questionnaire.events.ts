import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { LikertScoreSchema } from './likert/likert-question';

const kind = F.picklist(['standard', 'likert'], 'вида анкеты');

const ownerInfo = v.pipe(
  v.record(v.string(), v.unknown()),
  v.description(
    'Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету»), прочее модуль не толкует и передаёт как есть',
  ),
);

/**
 * События анкеты. `ownerInfo` — данные владельца: модуль анкет читает из
 * них только `courseId` (курс задачи «Завершить анкету»), прочее не толкует;
 * адресата и текст уведомления определяет потребитель (бот).
 */
export const QuestionnaireEvents = EventDef.define(
  'questionnaire.questionnaire',
  {
    started: {
      label: 'Анкета запущена',
      description:
        'Анкета создана сразу в работе: респондент начинает заполнение с первого вопроса.',
      payload: v.object({
        questionnaireId: F.uuid('анкеты'),
        respondentId: F.uuid('респондента'),
        kind,
        ownerInfo,
      }),
    },
    invited: {
      label: 'Респондент приглашён пройти анкету',
      description:
        'Создана анкета-приглашение (likert): респондент принимает приглашение или отказывается.',
      payload: v.object({
        questionnaireId: F.uuid('анкеты'),
        respondentId: F.uuid('респондента'),
        kind,
        ownerInfo,
      }),
    },
    completed: {
      label: 'Анкета завершена',
      description:
        'Респондент ответил на последний вопрос. У likert с событием идут баллы по подкатегориям.',
      payload: v.variant('kind', [
        v.object({
          questionnaireId: F.uuid('анкеты'),
          respondentId: F.uuid('респондента'),
          kind: v.pipe(v.literal('standard'), v.description('Вид анкеты')),
          ownerInfo,
        }),
        v.object({
          questionnaireId: F.uuid('анкеты'),
          respondentId: F.uuid('респондента'),
          kind: v.pipe(v.literal('likert'), v.description('Вид анкеты')),
          ownerInfo,
          likertScores: v.pipe(
            v.array(LikertScoreSchema),
            v.description('Баллы по подкатегориям likert-анкеты'),
          ),
        }),
      ]),
    },
    abandoned: {
      label: 'Анкета прервана',
      description:
        'Анкета прервана: пользователем или отказом от приглашения; `timeout` — у анкет, закрытых по простою раньше (по простою анкета больше не закрывается).',
      payload: v.object({
        questionnaireId: F.uuid('анкеты'),
        respondentId: F.uuid('респондента'),
        kind,
        ownerInfo,
        reason: F.picklist(
          ['timeout', 'by_user', 'declined'],
          'причины прерывания',
        ),
      }),
    },
    continueInvite: {
      label: 'Приглашение продолжить анкету',
      description:
        'Анкета простаивает сутки, затем неделю: респонденту отправляется приглашение продолжить заполнение (два раза на один простой).',
      payload: v.object({
        questionnaireId: F.uuid('анкеты'),
        respondentId: F.uuid('респондента'),
        kind,
        ownerInfo,
      }),
    },
  },
);
