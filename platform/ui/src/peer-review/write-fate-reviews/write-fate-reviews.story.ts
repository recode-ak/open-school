import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReviewCampaignScreenDef } from '../shared/review-campaign.screen';
import { ReviewInputScreenDef } from '../shared/review-input.screen';
import { WriteReviewsStoryDef } from '../write-reviews/write-reviews.story';
// gen:imports

/**
 * Отзывы после потока: студент, чья учёба в потоке закончилась, входит в
 * окно отзывов — вариантом «✍️ Написать отзывы» задачи «Отзывы после потока»
 * в «Моих задачах» (вклад `subjectReviewsTask`); другого входа нет. Окно и
 * ввод — общие с «Отзывами» (`writeReviews`); после записи — назад в окно с
 * заметкой, «Назад» беседы — к задаче. Хаб отзывов — связь `leads`: туда ведёт
 * «↩️ Мои отзывы».
 */
export const WriteFateReviewsStoryDef = StoryDef.define({
  name: 'writeFateReviews',
  label: 'Отзывы после потока',
  description:
    'Студент, чья учёба в потоке закончилась, пишет отзывы ментору и тем, кто учился рядом: окно отзывов, адресат, ввод; текст можно переписать.',
  hint: 'Напиши отзывы, пока окно открыто',
  callers: ['user'],
  goal: 'чтобы ментор, соученики и школа узнали, что было полезно и что мешало',
  start: ReviewCampaignScreenDef,
  screens: [
    ReviewCampaignScreenDef,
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
