import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReviewInputScreenDef } from '../shared/review-input.screen';
import { WriteReviewsStoryDef } from '../write-reviews/write-reviews.story';
// gen:imports

/**
 * Отзыв о подопечном: ментор входит сразу в ввод отзыва подопечному —
 * вариантом «✍️ Написать отзыв» задачи «Отзыв о подопечном» в «Моих задачах»
 * (вклад `mentorReviewTask`); другого входа нет. Экран ввода — общий с
 * «Отзывами» (`writeReviews`); после записи — назад, откуда пришёл, с
 * заметкой. Хаб отзывов — связь `leads`: туда ведёт «↩️ Мои отзывы» ввода.
 */
export const WriteMenteeReviewStoryDef = StoryDef.define({
  name: 'writeMenteeReview',
  label: 'Отзыв о подопечном',
  description:
    'Ментор пишет отзыв о подопечном, чья учёба в потоке закончилась: сразу ввод отзыва, пока окно отзывов открыто; текст можно переписать.',
  hint: 'Напиши отзыв о подопечном, пока окно открыто',
  callers: ['user'],
  goal: 'чтобы подопечный и все в школе знали, что у него получалось и над чем стоит поработать',
  start: ReviewInputScreenDef,
  screens: [
    ReviewInputScreenDef,
    // gen:screens
  ],
  outcomes: {
    sent: {
      label: '✅ Отзыв отправлен',
      description: 'Адресату пришло уведомление.',
      exits: [ReviewInputScreenDef.exits.sent],
    },
    updated: {
      label: '✏️ Отзыв обновлён',
      description: 'Новый текст заменил прежний — адресату пришло уведомление.',
      exits: [ReviewInputScreenDef.exits.updated],
    },
    unchanged: {
      label: '✏️ Отзыв не изменился',
      description: 'Текст тот же — адресату ничего не пришло.',
      exits: [ReviewInputScreenDef.exits.unchanged],
    },
  },
  leads: (): readonly AnyStoryDef[] => [WriteReviewsStoryDef],
});
