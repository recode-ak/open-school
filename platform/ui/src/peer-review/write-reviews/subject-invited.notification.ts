import { ReviewCampaignEvents } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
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

/**
 * Субъект окна судьбы узнаёт, что открыто окно отзывов; список адресатов — на
 * экране кампании. Ментору — свой Def: тексты разные, а получателя `load`
 * не знает.
 */
export const SubjectInvitedNotificationDef = NotificationDef.define({
  name: 'subjectInvited',
  label: 'Окно отзывов открыто',
  description:
    'Студенту сообщают, что открыто окно отзывов о его судьбе в потоке.',
  event: ReviewCampaignEvents.created,
  recipients: { from: 'payload', fields: ['subjectId'] },
  reads: [GetStreamUcDef],
  data: v.object({
    context: ReviewCampaignFields.context,
    title: ReviewCampaignFields.title,
    outcome: ReviewCampaignFields.subjectOutcome,
  }),
  links: () => [ReviewCampaignScreenDef],
  examples: {
    completed: {
      label: 'Завершил',
      description: 'Студент завершил обучение.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'completed_passed',
      },
    },
    dropped: {
      label: 'Забросил',
      description: 'Студент покинул обучение.',
      payload: { ...EXAMPLE_PAYLOAD, subjectOutcome: 'dropped' },
      data: {
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'dropped',
      },
    },
    neverStarted: {
      label: 'Не начал',
      description: 'Студент записался, но не начал обучение.',
      payload: { ...EXAMPLE_PAYLOAD, subjectOutcome: 'never_started' },
      data: {
        context: 'stream_fate',
        title: STREAM_TITLE,
        outcome: 'never_started',
      },
    },
  },
});
