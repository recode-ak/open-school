import { ReviewEvents } from '@o-scl/domain/peer-review/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ScopeReviewsScreenDef } from './scope-reviews.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  reviewId: '00000000-0000-4000-8000-0000000e0301',
  campaignId: '00000000-0000-4000-8000-0000000e0302',
  scopeId: '00000000-0000-4000-8000-0000000e0303',
  authorId: '00000000-0000-4000-8000-0000000e0304',
  recipientId: '00000000-0000-4000-8000-0000000e0305',
  direction: 'student_student',
};

const ReviewRelation = v.pipe(
  v.picklist(['classmate', 'student', 'mentor']),
  v.description('Кем автор приходится адресату: соученик, студент или ментор'),
);

/** Адресат узнаёт о первом отзыве о себе; перезапись текста события не даёт. */
export const ReviewReceivedNotificationDef = NotificationDef.define({
  name: 'reviewReceived',
  label: 'Новый отзыв',
  description:
    'Адресату сообщают, что о нём написали отзыв: автор и его роль; ссылка открывает карточку этого отзыва.',
  event: ReviewEvents.created,
  recipients: { from: 'payload', fields: ['recipientId'] },
  reads: [GetUsersByIdsUcDef],
  data: v.object({
    name: v.optional(
      v.pipe(v.string(), v.description('Имя автора; нет — профиль не найден')),
    ),
    relation: ReviewRelation,
  }),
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
