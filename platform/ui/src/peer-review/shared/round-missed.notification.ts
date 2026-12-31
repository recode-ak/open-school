import { RoundMarkEvents } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../../streams/shared/inactivity-data';
import { CAMPAIGN_A, STREAM_A, STREAM_TITLE, STUDENT } from './review-examples';
import { EXAMPLE_CLOSES_AT } from './review-round-data';

const PAYLOAD = {
  roundId: '00000000-0000-4000-8000-0000000e0501',
  askedId: CAMPAIGN_A,
  personId: STUDENT,
  closedAt: EXAMPLE_CLOSES_AT,
  streamId: STREAM_A,
  subjectId: STUDENT,
} as const;

/** Срок вышел, а ответа нет. Делать нечего — кнопок нет. */
export const RoundMissedNotificationDef = NotificationDef.define({
  name: 'reviewWindowClosed',
  label: 'Окно отзывов закрылось',
  description:
    'Тому, кто до срока не написал и не пропустил отзыв, сообщают, что время вышло.',
  event: RoundMarkEvents.missed,
  recipients: { from: 'payload', fields: ['personId'] },
  reads: [GetStreamUcDef],
  data: v.object({ streamTitle: v.optional(StreamTitle) }),
  examples: {
    titled: {
      label: 'Поток известен',
      description: 'Поток отдельной строкой.',
      payload: PAYLOAD,
      data: { streamTitle: STREAM_TITLE },
    },
    unread: {
      label: 'Поток не прочитан',
      description: 'Только то, что время вышло.',
      payload: PAYLOAD,
      data: {},
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название предельной длины.',
      payload: PAYLOAD,
      data: { streamTitle: LONG_STREAM_TITLE },
    },
  },
});
