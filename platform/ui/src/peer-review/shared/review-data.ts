import {
  CampaignAuthorRoleSchema,
  CampaignContextSchema,
  StudentLeftBySchema,
  StudentOutcomeSchema,
} from '@o-scl/domain/peer-review/contract';
import * as v from 'valibot';

/** Неотрицательное целое поле данных. */
export const reviewCount = (description: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(description));

/**
 * Отзыв до этой длины встаёт на карточку целиком при любых именах и названии
 * потока; длиннее — может быть обрезан, и целый стоит среди прежних текстов.
 */
export const REVIEW_WHOLE_ON_CARD = 3000;

/** Роль участника отзыва: ментор потока или студент. */
export const ReviewSide = v.pipe(
  v.picklist(['mentor', 'student']),
  v.description('Роль в отзыве: ментор потока или студент'),
);

/** Кто прочтёт: закрытый круг polis отдаёт отзывы всем, автор — по имени. */
export const REVIEW_READERS = {
  one: 'Отзыв увидит любой, не только в школе, — с твоим именем.',
  many: 'Отзывы увидит любой, не только в школе, — с твоим именем.',
} as const;

/** Роль адресата для текстов: ментор потока или студент. */
export const ReviewRecipientRole = v.pipe(
  ReviewSide,
  v.description('Роль адресата: ментор потока или студент'),
);

/** Поля карточки кампании, общие у хаба, кампании и ввода. */
export const ReviewCampaignFields = {
  title: v.pipe(v.string(), v.description('Название потока кампании')),
  context: CampaignContextSchema,
  myRole: CampaignAuthorRoleSchema,
  subjectOutcome: StudentOutcomeSchema,
  leftBy: v.pipe(
    v.optional(StudentLeftBySchema),
    v.description(
      'Кто закончил учёбу в окне «ушёл»: сам или «перестал учиться»; у окна «завершил» и прежних окон нет',
    ),
  ),
  subjectName: v.optional(
    v.pipe(v.string(), v.description('Имя субъекта окна; нет — не найдено')),
  ),
};
