import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { WishEvents } from '@o-scl/domain/wish/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReminderFields } from '../shared/questionnaire-data';
import {
  COURSE_EXAMPLE_ID,
  COURSE_EXAMPLE_TITLE,
  QUESTIONNAIRE_EXAMPLE_ID,
} from '../shared/questionnaire-examples';
import { QuestionnaireScreenDef } from './questionnaire.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  userId: '00000000-0000-4000-8000-0000000e0402',
  courseId: COURSE_EXAMPLE_ID,
  questionnaireId: QUESTIONNAIRE_EXAMPLE_ID,
};

/** Человек молчит сутки, затем неделю: его зовут продолжить; ссылка — экран анкеты с подписью «что сделать». */
export const QuestionnaireContinueNotificationDef = NotificationDef.define({
  name: 'questionnaireContinue',
  label: 'Продолжим анкету',
  description:
    'Желающий начал анкету и перестал отвечать: напоминание через сутки и через неделю молчания — ответы сохранены, приглашение на набор только после анкеты.',
  event: WishEvents.reminded,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetMyAnswerUcDef, GetCourseUcDef],
  data: v.object(ReminderFields),
  links: () => [
    { screen: QuestionnaireScreenDef, label: '▶️ Продолжить анкету' },
  ],
  examples: {
    course: {
      label: 'Анкета по курсу',
      description: 'Осталось несколько вопросов, курс прочитан.',
      payload: EXAMPLE_PAYLOAD,
      data: { remaining: 3, course: COURSE_EXAMPLE_TITLE },
    },
    ready: {
      label: 'Осталось «Готово»',
      description: 'Ответы на все вопросы есть, анкета не закончена.',
      payload: EXAMPLE_PAYLOAD,
      data: { remaining: 0, course: COURSE_EXAMPLE_TITLE },
    },
    noCourse: {
      label: 'Курс не прочитан',
      description: 'Название курса узнать не вышло: текст без него.',
      payload: EXAMPLE_PAYLOAD,
      data: { remaining: 3 },
    },
  },
});
