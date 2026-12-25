import { StoryDef } from 'dmg-ui';
import { RequestQuestionnaireScreenDef } from './request-questionnaire.screen';
// gen:imports

/**
 * Анкета подавшего заявку: ментор потока открывает ответы анкеты курса
 * переходом «📝 Анкета» с карточки задачи «Мои задачи» (вклад
 * `enrollmentRequestTask`). Один экран, выходов и связей нет — возврат
 * «Назад» беседы к карточке.
 */
export const ViewRequestQuestionnaireStoryDef = StoryDef.define({
  name: 'viewRequestQuestionnaire',
  label: 'Анкета подавшего заявку',
  description:
    'Ментор потока читает ответы анкеты курса человека, который просится в идущий поток: только чтение, пока заявка ждёт решения.',
  hint: 'Прочитай ответы анкеты, прежде чем решать заявку',
  callers: ['user'],
  goal: 'чтобы решить заявку в поток, зная, чего человек ждёт от курса',
  start: RequestQuestionnaireScreenDef,
  screens: [
    RequestQuestionnaireScreenDef,
    // gen:screens
  ],
  outcomes: {},
});
