import { RoundMarkEvents } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../../streams/shared/inactivity-data';
import { ScopeReviewsScreenDef } from '../read-scope-reviews/scope-reviews.screen';
import { MENTOR, STREAM_A, STREAM_TITLE, STUDENT } from './review-examples';

const PAYLOAD = {
  roundId: '00000000-0000-4000-8000-0000000e0501',
  ...{ recipientId: MENTOR, personId: STUDENT, streamId: STREAM_A },
} as const;

/** Тот, о ком написали, дописал рядом своё: пишем каждому, кто о нём сказал. */
export const OwnReviewWordNotificationDef = NotificationDef.define({
  name: 'ownReviewWord',
  label: 'К отзыву дописали своё',
  description:
    'Автору отзыва сообщают, что тот, о ком он написал, дописал рядом своё или изменил это: поток и имя. Сам отзыв не меняется.',
  event: RoundMarkEvents.ownWord,
  recipients: { from: 'payload', fields: ['recipientId'] },
  reads: [GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    name: v.optional(
      v.pipe(v.string(), v.description('Кто дописал; нет — не найден')),
    ),
  }),
  links: () => [{ screen: ScopeReviewsScreenDef, label: 'Читать отзывы' }],
  examples: {
    student: {
      label: 'Дописал студент',
      description: 'Ментору сообщают о слове его студента.',
      payload: PAYLOAD,
      data: { streamTitle: STREAM_TITLE, name: 'Лия Сон' },
    },
    unread: {
      label: 'Имя и поток не прочитаны',
      description: 'Кто дописал, видно по кнопке.',
      payload: PAYLOAD,
      data: {},
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название предельной длины.',
      payload: PAYLOAD,
      data: { streamTitle: LONG_STREAM_TITLE, name: 'Лия Сон' },
    },
  },
});
