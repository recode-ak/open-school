import { RoundMarkEvents } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../../streams/shared/inactivity-data';
import { CAMPAIGN_A, STREAM_A, STREAM_TITLE, STUDENT } from './review-examples';
import { ReviewRoundScreenDef } from './review-round.screen';
import {
  EXAMPLE_CLOSES_AT,
  EXAMPLE_MOMENT,
  roundMoment,
} from './review-round-data';

const PAYLOAD = {
  roundId: '00000000-0000-4000-8000-0000000e0501',
  askedId: CAMPAIGN_A,
  personId: STUDENT,
  progress: 'not_written',
  expiresAt: EXAMPLE_CLOSES_AT,
  streamId: STREAM_A,
  subjectId: STUDENT,
} as const;

/** До конца окна сутки, а «Готово» не нажато: зовут написать или отправить. */
export const RoundLastDayNotificationDef = NotificationDef.define({
  name: 'reviewLastDay',
  label: 'Остались сутки',
  description:
    'Тому, кто не нажал «Готово», за сутки до конца окна напоминают написать отзыв или отправить написанный.',
  event: RoundMarkEvents.lastDay,
  recipients: { from: 'payload', fields: ['personId'] },
  reads: [GetStreamUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    until: roundMoment('Когда окно закроется'),
    written: v.pipe(
      v.boolean(),
      v.description('Отзыв написан, но не отправлен'),
    ),
  }),
  links: () => [{ screen: ReviewRoundScreenDef, label: '✍️ К отзывам' }],
  examples: {
    notWritten: {
      label: 'Не писал',
      description: 'Отзыв ещё не написан.',
      payload: PAYLOAD,
      data: {
        streamTitle: STREAM_TITLE,
        until: EXAMPLE_MOMENT,
        written: false,
      },
    },
    notSent: {
      label: 'Не отправил',
      description: 'Отзыв написан, «Готово» не нажато.',
      payload: { ...PAYLOAD, progress: 'not_sent' },
      data: { streamTitle: STREAM_TITLE, until: EXAMPLE_MOMENT, written: true },
    },
    noTitle: {
      label: 'Поток не прочитан',
      description: 'Сообщение без названия потока.',
      payload: PAYLOAD,
      data: { until: EXAMPLE_MOMENT, written: false },
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название предельной длины.',
      payload: PAYLOAD,
      data: {
        streamTitle: LONG_STREAM_TITLE,
        until: EXAMPLE_MOMENT,
        written: true,
      },
    },
  },
});
