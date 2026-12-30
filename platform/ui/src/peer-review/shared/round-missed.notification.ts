import { RoundMarkEvents } from '@o-scl/domain/peer-review/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../../streams/shared/inactivity-data';
import { CAMPAIGN_A, STREAM_A, STREAM_TITLE, STUDENT } from './review-examples';
import {
  EXAMPLE_CLOSES_AT,
  EXAMPLE_MOMENT,
  roundMoment,
} from './review-round-data';

const PAYLOAD = {
  roundId: '00000000-0000-4000-8000-0000000e0501',
  askedId: CAMPAIGN_A,
  personId: STUDENT,
  closedAt: EXAMPLE_CLOSES_AT,
  streamId: STREAM_A,
  subjectId: STUDENT,
} as const;

/** Окно закрылось по сроку, а «Готово» не нажато. Делать нечего — кнопок нет. */
export const RoundMissedNotificationDef = NotificationDef.define({
  name: 'reviewWindowClosed',
  label: 'Окно отзывов закрылось',
  description:
    'Тому, кто не нажал «Готово» до срока, сообщают, что окно закрылось: отзыв не написан или остался неотправленным.',
  event: RoundMarkEvents.missed,
  recipients: { from: 'payload', fields: ['personId'] },
  reads: [GetMyAnswerUcDef, GetStreamUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    closedOn: roundMoment('Когда окно закрылось'),
    written: v.optional(
      v.pipe(
        v.boolean(),
        v.description('Был ли отзыв написан; polis не ответил — поля нет'),
      ),
    ),
  }),
  examples: {
    notWritten: {
      label: 'Не писал',
      description: 'Отзыв не написан.',
      payload: PAYLOAD,
      data: {
        streamTitle: STREAM_TITLE,
        closedOn: EXAMPLE_MOMENT,
        written: false,
      },
    },
    notSent: {
      label: 'Не отправил',
      description: 'Отзыв написан, «Готово» не нажато.',
      payload: PAYLOAD,
      data: {
        streamTitle: STREAM_TITLE,
        closedOn: EXAMPLE_MOMENT,
        written: true,
      },
    },
    unread: {
      label: 'Поток и ответ не прочитаны',
      description: 'Только то, что окно закрылось.',
      payload: PAYLOAD,
      data: { closedOn: EXAMPLE_MOMENT },
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название предельной длины.',
      payload: PAYLOAD,
      data: {
        streamTitle: LONG_STREAM_TITLE,
        closedOn: EXAMPLE_MOMENT,
        written: true,
      },
    },
  },
});
