import { ReviewCampaignEvents } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewCampaignFields } from '../shared/review-data';
import { STREAM_TITLE } from '../shared/review-examples';
import { ReviewCampaignScreenDef } from './review-campaign.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  campaignId: '00000000-0000-4000-8000-0000000e0302',
  context: 'stream_fate',
  scopeId: '00000000-0000-4000-8000-0000000e0303',
  subjectId: '00000000-0000-4000-8000-0000000e0304',
  mentorId: '00000000-0000-4000-8000-0000000e0305',
  subjectOutcome: 'completed_passed',
};

/** Ментор потока узнаёт, что открыто окно отзывов о его подопечном; субъекту — `subjectInvited`. */
export const MentorInvitedNotificationDef = NotificationDef.define({
  name: 'mentorInvited',
  label: 'Окно отзывов о подопечном',
  description:
    'Ментору сообщают, что открыто окно отзывов о судьбе его подопечного в потоке.',
  event: ReviewCampaignEvents.created,
  recipients: { from: 'payload', fields: ['mentorId'] },
  reads: [GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    context: ReviewCampaignFields.context,
    title: ReviewCampaignFields.title,
    outcome: ReviewCampaignFields.subjectOutcome,
    name: ReviewCampaignFields.subjectName,
  }),
  links: () => [ReviewCampaignScreenDef],
  examples: {
    completed: {
      label: 'Подопечный завершил',
      description: 'Подопечный завершил обучение.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'completed_passed',
        name: 'Иван Студентов',
      },
    },
    left: {
      label: 'Подопечный выбыл',
      description: 'Подопечный покинул обучение.',
      payload: { ...EXAMPLE_PAYLOAD, subjectOutcome: 'dropped' },
      data: {
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'dropped',
        name: 'Ольга Студентова',
      },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиль подопечного не найден — запасное слово.',
      payload: { ...EXAMPLE_PAYLOAD, subjectOutcome: 'never_started' },
      data: {
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'never_started',
      },
    },
  },
});
