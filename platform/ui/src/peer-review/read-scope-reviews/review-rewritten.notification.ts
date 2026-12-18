import { ReviewEvents } from '@o-scl/domain/peer-review/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import {
  REVIEW_NOTICE_PAYLOAD as EXAMPLE_PAYLOAD,
  ReviewNoticeData,
} from './review-notice-data';
import { ScopeReviewsScreenDef } from './scope-reviews.screen';

/**
 * Адресат узнаёт, что автор заменил текст отзыва о нём другим, — как о новом
 * отзыве (принцип «Изменилось сообщённое»); тот же текст события не даёт.
 */
export const ReviewRewrittenNotificationDef = NotificationDef.define({
  name: 'reviewRewritten',
  label: 'Отзыв переписан',
  description:
    'Адресату сообщают, что автор заменил текст отзыва о нём: автор и его роль; ссылка открывает карточку этого отзыва с новым текстом.',
  event: ReviewEvents.rewritten,
  recipients: { from: 'payload', fields: ['recipientId'] },
  reads: [GetUsersByIdsUcDef],
  data: ReviewNoticeData,
  links: () => [ScopeReviewsScreenDef],
  examples: {
    classmate: {
      label: 'От соученика',
      description: 'Отзыв переписал студент того же потока.',
      payload: EXAMPLE_PAYLOAD,
      data: { name: 'Иван Студентов', relation: 'classmate' },
    },
    mentor: {
      label: 'От ментора',
      description: 'Отзыв студенту переписал его ментор.',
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
