import { ReviewEvents } from '@o-scl/domain/peer-review/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import {
  REVIEW_NOTICE_PAYLOAD as EXAMPLE_PAYLOAD,
  ReviewNoticeData,
} from './review-notice-data';
import { ScopeReviewsScreenDef } from './scope-reviews.screen';

/** Адресат узнаёт о первом отзыве о себе; о замене текста — `reviewRewritten`. */
export const ReviewReceivedNotificationDef = NotificationDef.define({
  name: 'reviewReceived',
  label: 'Новый отзыв',
  description:
    'Адресату сообщают, что о нём написали отзыв: автор и его роль; ссылка открывает карточку этого отзыва.',
  event: ReviewEvents.created,
  recipients: { from: 'payload', fields: ['recipientId'] },
  reads: [GetUsersByIdsUcDef],
  data: ReviewNoticeData,
  links: () => [ScopeReviewsScreenDef],
  examples: {
    classmate: {
      label: 'От соученика',
      description: 'Отзыв написал студент того же потока.',
      payload: EXAMPLE_PAYLOAD,
      data: { name: 'Иван Студентов', relation: 'classmate' },
    },
    student: {
      label: 'От студента',
      description: 'Отзыв ментору написал его студент.',
      payload: { ...EXAMPLE_PAYLOAD, direction: 'student_mentor' },
      data: { name: 'Ольга Студентова', relation: 'student' },
    },
    mentor: {
      label: 'От ментора',
      description: 'Отзыв студенту написал его ментор.',
      payload: { ...EXAMPLE_PAYLOAD, direction: 'mentor_student' },
      data: { name: 'Алексей Ментор', relation: 'mentor' },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиль автора не найден — уведомление без имени.',
      payload: EXAMPLE_PAYLOAD,
      data: { relation: 'classmate' },
    },
  },
});
