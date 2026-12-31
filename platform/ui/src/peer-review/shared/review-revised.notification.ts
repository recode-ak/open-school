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
  ...{ recipientId: STUDENT, authorId: MENTOR },
  ...{ relation: 'mentor', streamId: STREAM_A },
} as const;

/**
 * Автор исправил отправленный отзыв или написал впервые, когда круг уже закрыт:
 * пишем только тому, о ком этот отзыв.
 */
export const ReviewRevisedNotificationDef = NotificationDef.define({
  name: 'reviewRevised',
  label: 'Отзыв изменён',
  description:
    'Адресату сообщают, что автор исправил отзыв о нём или написал новый после закрытия окна: поток, автор и кем он приходится. Прежний текст, если был, остаётся виден рядом.',
  event: RoundMarkEvents.revised,
  recipients: { from: 'payload', fields: ['recipientId'] },
  reads: [GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    name: v.optional(
      v.pipe(v.string(), v.description('Имя автора; нет — не найдено')),
    ),
    relation: v.pipe(
      v.picklist(['mentor', 'student', 'classmate']),
      v.description('Кем автор приходится адресату'),
    ),
    isFirst: v.optional(
      v.pipe(
        v.boolean(),
        v.description('Отзыв новый; нет — исправлен, прежний текст был'),
      ),
    ),
  }),
  links: () => [{ screen: ScopeReviewsScreenDef, label: 'Читать отзывы' }],
  examples: {
    mentor: {
      label: 'От ментора',
      description: 'Ментор исправил отзыв о студенте.',
      payload: PAYLOAD,
      data: {
        ...{ streamTitle: STREAM_TITLE, name: 'Анна Ли' },
        relation: 'mentor',
      },
    },
    first: {
      label: 'Новый',
      description: 'До закрытия окна автор об этом человеке не писал.',
      payload: { ...PAYLOAD, isFirst: true },
      data: {
        ...{ streamTitle: STREAM_TITLE, name: 'Анна Ли' },
        ...{ relation: 'mentor', isFirst: true },
      },
    },
    unread: {
      label: 'Имя и поток не прочитаны',
      description: 'Вместо имени — только роль, названия потока нет.',
      payload: PAYLOAD,
      data: { relation: 'classmate' },
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название предельной длины.',
      payload: PAYLOAD,
      data: {
        ...{ streamTitle: LONG_STREAM_TITLE, name: 'Анна Ли' },
        relation: 'mentor',
      },
    },
  },
});
