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
import {
  MENTOR,
  PEER_A,
  STREAM_A,
  STREAM_TITLE,
  STUDENT,
} from './review-examples';

const author = v.object({
  name: v.optional(
    v.pipe(v.string(), v.description('Имя автора; нет — не найдено')),
  ),
  relation: v.pipe(
    v.picklist(['mentor', 'student', 'classmate']),
    v.description('Кем автор приходится адресату'),
  ),
});

const PAYLOAD = {
  roundId: '00000000-0000-4000-8000-0000000e0501',
  recipientId: STUDENT,
  authors: [
    { personId: MENTOR, relation: 'mentor' },
    { personId: PEER_A, relation: 'classmate' },
  ],
  streamId: STREAM_A,
  subjectId: STUDENT,
  subjectOutcome: 'completed_passed',
} as const;

const ANNA = { name: 'Анна Ли', relation: 'mentor' } as const;
const PETR = { name: 'Пётр Ким', relation: 'classmate' } as const;

/**
 * Окно закрылось, и о человеке написали: одно сообщение на всех авторов. Имя
 * прежнее — по нему сообщение узнают старые кнопки.
 */
export const ReviewsToldNotificationDef = NotificationDef.define({
  name: 'reviewReceived',
  label: 'Новый отзыв',
  description:
    'Адресату сообщают, что окно закрылось и о нём написали: поток, авторы и кем они ему приходятся.',
  event: RoundMarkEvents.told,
  recipients: { from: 'payload', fields: ['recipientId'] },
  reads: [GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    authors: v.pipe(v.array(author), v.description('Кто написал')),
  }),
  links: () => [{ screen: ScopeReviewsScreenDef, label: 'Читать отзывы' }],
  examples: {
    several: {
      label: 'Несколько авторов',
      description: 'Написали ментор и одногруппник.',
      payload: PAYLOAD,
      data: { streamTitle: STREAM_TITLE, authors: [ANNA, PETR] },
    },
    one: {
      label: 'Один автор',
      description: 'Ментору написал его студент.',
      payload: PAYLOAD,
      data: {
        streamTitle: STREAM_TITLE,
        authors: [{ name: 'Иван Соколов', relation: 'student' }],
      },
    },
    unread: {
      label: 'Имя и поток не прочитаны',
      description: 'Вместо имени — только роль, названия потока нет.',
      payload: PAYLOAD,
      data: { authors: [{ relation: 'mentor' }, PETR] },
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название предельной длины.',
      payload: PAYLOAD,
      data: { streamTitle: LONG_STREAM_TITLE, authors: [ANNA] },
    },
  },
});
