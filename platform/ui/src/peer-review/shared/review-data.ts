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

/** Состояние окна кампании на экранах кампании и ввода. */
export const ReviewWindowStatus = v.pipe(
  v.picklist(['open', 'closed', 'missing']),
  v.description(
    'Окно: открыто, закрыто или кампании нет (в том числе чужая — отказ доступа неотличим)',
  ),
);

/** Роль участника отзыва: ментор потока или студент. */
export const ReviewSide = v.pipe(
  v.picklist(['mentor', 'student']),
  v.description('Роль в отзыве: ментор потока или студент'),
);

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

/** Прогресс кампании: написано, положено, остаток дней. */
export const ReviewProgressFields = {
  done: reviewCount('Мои отзывы в кампании'),
  total: reviewCount('Адресатов у меня по политике окна'),
  daysLeft: reviewCount('Остаток окна в днях (0 — окно закрыто)'),
};

/**
 * Чем кончилась учёба по снимку окна судьбы — признак ветки первой строки
 * задач отзывов: итог модуля (окно «завершил») или кто закончил (окно «ушёл»);
 * у окна до снимка поля нет.
 */
export const FateEndingField = v.optional(
  v.pipe(
    v.picklist(['advanced', 'not_advanced', 'unfinished', 'self', 'stopped']),
    v.description(
      'Чем кончилась учёба: итог модуля — пройден, пройден, но не освоен, не пройден; ушёл — сам или «перестал учиться»; снимка у окна нет — нет',
    ),
  ),
);
