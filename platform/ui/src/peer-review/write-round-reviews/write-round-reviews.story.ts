import { StoryDef } from 'dmg-ui';
import { ReviewGuideScreenDef } from '../shared/review-guide.screen';
import { ReviewRevisionScreenDef } from '../shared/review-revision.screen';
import { ReviewRoundScreenDef } from '../shared/review-round.screen';
import { ReviewTakeBackScreenDef } from '../shared/review-take-back.screen';
import { ReviewWordsScreenDef } from '../shared/review-words.screen';
import { ReviewRoundsScreenDef } from './review-rounds.screen';

/**
 * Написать отзывы из «Мои отзывы». Имя прежнее: на него ведут хабы учёбы и
 * ментора.
 */
export const WriteRoundReviewsStoryDef = StoryDef.define({
  name: 'writeReviews',
  label: 'Отзывы',
  description:
    'Человек выбирает своё открытое окно, пишет, кому хочет, и нажимает «Готово».',
  hint: 'Расскажи о менторе и соучениках, пока открыто окно отзывов',
  callers: ['user'],
  goal: 'чтобы поделиться отзывом и помочь школе стать лучше',
  start: ReviewRoundsScreenDef,
  screens: [
    ReviewRoundsScreenDef,
    ReviewRoundScreenDef,
    ReviewWordsScreenDef,
    ReviewRevisionScreenDef,
    ReviewTakeBackScreenDef,
    ReviewGuideScreenDef,
  ],
  outcomes: {
    written: {
      label: '📝 Отзыв записан',
      description: 'Черновик записан; уйдёт он по «Готово».',
      exits: [ReviewWordsScreenDef.exits.written],
    },
    mainMenu: {
      label: 'В главное меню',
      description: 'Человек открывает главное меню.',
      exits: [ReviewRoundsScreenDef.exits.mainMenu],
      after: 'home',
    },
  },
});
