import { F } from 'dmg-core';
import * as v from 'valibot';
import { ReviewCampaignFields, reviewCount } from './review-data';

/** Что человек видит, открыв окно отзывов: одно у окна и ввода. */
export const REVIEW_ROUND_STATUSES = [
  'open',
  'sent',
  'opened',
  'closed',
  'returned',
  'missing',
] as const;

export const ReviewRoundStatus = v.pipe(
  v.picklist(REVIEW_ROUND_STATUSES),
  v.description(
    'Окно: пишут; отправлено, ждём второго; отправлено, отзывы открыты; закрылось без «Готово»; закрыто возвратом студента; окна нет — кнопка прежняя или окно чужое',
  ),
);

/** Отправленный отзыв об одном человеке: одно у правки и снятия. */
export const SentReviewStatus = v.pipe(
  v.picklist(['ready', 'notSent', 'missing']),
  v.description(
    'Отзывы отправлены; «Готово» не нажато; окна нет или о человеке в нём не спрашивают',
  ),
);

/** Окно отзывов в карточке хаба и на своём экране. */
export const ReviewRoundFields = {
  ...ReviewCampaignFields,
  closesAt: F.timestamp('когда окно закроется, а у закрытого — закрылось'),
};

/** Сколько человек уже сказал. */
export const ReviewRoundProgress = {
  done: reviewCount('Сколько моих отзывов записано'),
  total: reviewCount('О скольких меня спрашивают'),
};

/** Срок словами — в карточке «На мне» и уведомлениях: подстановка время не знает. */
export const roundMoment = (about: string) =>
  v.pipe(
    v.string(),
    v.description(`${about} — «2 января, 14:00», в зоне человека`),
  );

/** Срок окна в примерах: 2 января 2027, 14:00 в Уральске. */
export const EXAMPLE_CLOSES_AT = Date.UTC(2027, 0, 2, 9);
/** Он же словами. */
export const EXAMPLE_MOMENT = '2 января, 14:00';
