import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  GetRespondentViewUcDef,
  QuestionnaireEvents,
} from '@o-scl/domain/questionnaire/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReminderFields } from '../shared/questionnaire-data';
import { COURSE_EXAMPLE_TITLE } from '../shared/questionnaire-examples';
import { QuestionnaireScreenDef } from './questionnaire.screen';

/** Анкета простаивает сутки, затем неделю: респондента зовут продолжить; ссылка — экран анкеты с подписью «что сделать». */
export const QuestionnaireContinueNotificationDef = NotificationDef.define({
  name: 'questionnaireContinue',
  label: 'Продолжим анкету',
  description:
    'Респондент начал анкету и перестал отвечать: напоминание через сутки и через неделю простоя — ответы сохранены, приглашение на набор только после анкеты.',
  event: QuestionnaireEvents.continueInvite,
  recipients: { from: 'payload', fields: ['respondentId'] },
  reads: [GetRespondentViewUcDef, GetCourseUcDef],
  data: v.object(ReminderFields),
  links: () => [
    { screen: QuestionnaireScreenDef, label: '▶️ Продолжить анкету' },
  ],
  examples: {
    course: {
      label: 'Анкета по курсу',
      description: 'Осталось несколько вопросов, курс известен.',
      data: { remaining: 3, course: COURSE_EXAMPLE_TITLE },
    },
    noCourse: {
      label: 'Анкета без курса',
      description: 'Курс владельца не определён: текст без названия.',
      data: { remaining: 3 },
    },
  },
});
