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

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  questionnaireId: '00000000-0000-4000-8000-0000000e0401',
  respondentId: '00000000-0000-4000-8000-0000000e0402',
  kind: 'standard',
  ownerInfo: { courseId: '00000000-0000-4000-8000-0000000e0403' },
};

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
      payload: EXAMPLE_PAYLOAD,
      data: { remaining: 3, course: COURSE_EXAMPLE_TITLE },
    },
    noCourse: {
      label: 'Анкета без курса',
      description: 'Курс владельца не определён: текст без названия.',
      payload: { ...EXAMPLE_PAYLOAD, ownerInfo: {} },
      data: { remaining: 3 },
    },
  },
});
