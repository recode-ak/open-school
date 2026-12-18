import * as v from 'valibot';

/**
 * Данные уведомлений адресату об отзыве — «новый отзыв» и «отзыв переписан»:
 * имя автора и кем он приходится адресату. Одно место у обоих описаний.
 */
export const ReviewNoticeData = v.object({
  name: v.optional(
    v.pipe(v.string(), v.description('Имя автора; нет — профиль не найден')),
  ),
  relation: v.pipe(
    v.picklist(['classmate', 'student', 'mentor']),
    v.description(
      'Кем автор приходится адресату: соученик, студент или ментор',
    ),
  ),
});

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
export const REVIEW_NOTICE_PAYLOAD = {
  reviewId: '00000000-0000-4000-8000-0000000e0301',
  campaignId: '00000000-0000-4000-8000-0000000e0302',
  scopeId: '00000000-0000-4000-8000-0000000e0303',
  authorId: '00000000-0000-4000-8000-0000000e0304',
  recipientId: '00000000-0000-4000-8000-0000000e0305',
  direction: 'student_student',
} as const;
