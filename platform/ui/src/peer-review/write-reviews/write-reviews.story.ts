import { StoryDef } from 'dmg-ui';
import { ReviewCampaignScreenDef } from '../shared/review-campaign.screen';
import { ReviewGuideScreenDef } from '../shared/review-guide.screen';
import { ReviewInputScreenDef } from '../shared/review-input.screen';
import { ReviewHubScreenDef } from './review-hub.screen';

/**
 * Написать отзывы: хаб открытых окон, кампания, ввод и справка. Входы
 * снаружи — «✍️ Написать отзывы» хабов учёбы и ментора (`start` — хаб) и
 * действие «↩️ Мои отзывы» окна и ввода из сторис задач отзывов. Окно и ввод —
 * общие с ними (`shared/`).
 */
export const WriteReviewsStoryDef = StoryDef.define({
  name: 'writeReviews',
  label: 'Отзывы',
  description:
    'Автор окна судьбы студента пишет отзывы адресатам: хаб кампаний, список адресатов, ввод текста и справка.',
  hint: 'Расскажи о менторе и одногруппниках, пока открыто окно отзывов',
  callers: ['user'],
  goal: 'чтобы поделиться отзывом и помочь школе стать лучше',
  start: ReviewHubScreenDef,
  screens: [
    ReviewHubScreenDef,
    ReviewCampaignScreenDef,
    ReviewInputScreenDef,
    ReviewGuideScreenDef,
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
    mainMenu: {
      label: 'В главное меню',
      description: 'Человек открывает главное меню из хаба отзывов.',
      exits: [ReviewHubScreenDef.exits.mainMenu],
      after: 'home',
    },
  },
});
