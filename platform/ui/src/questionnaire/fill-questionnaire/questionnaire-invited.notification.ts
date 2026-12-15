import { QuestionnaireEvents } from '@o-scl/domain/questionnaire/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { QuestionnaireScreenDef } from './questionnaire.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  questionnaireId: '00000000-0000-4000-8000-0000000e0401',
  respondentId: '00000000-0000-4000-8000-0000000e0402',
  kind: 'standard',
  ownerInfo: { courseId: '00000000-0000-4000-8000-0000000e0403' },
};

/** Респондента приглашают на короткую анкету (Лайкерт); ссылка — экран анкеты с «Начать» и «Пропустить». */
export const QuestionnaireInvitedNotificationDef = NotificationDef.define({
  name: 'questionnaireInvited',
  label: 'Приглашение на анкету',
  description:
    'Респонденту пришло приглашение пройти короткую анкету: принять или пропустить.',
  event: QuestionnaireEvents.invited,
  recipients: { from: 'payload', fields: ['respondentId'] },
  reads: [],
  data: v.object({}),
  links: () => [QuestionnaireScreenDef],
  examples: {
    sample: {
      label: 'Приглашение',
      description: 'Короткий текст и ссылка на анкету.',
      payload: EXAMPLE_PAYLOAD,
      data: {},
    },
  },
});
