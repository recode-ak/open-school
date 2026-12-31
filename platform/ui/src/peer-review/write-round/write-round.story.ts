import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReviewGuideScreenDef } from '../shared/review-guide.screen';
import { ReviewRevisionScreenDef } from '../shared/review-revision.screen';
import { ReviewRoundScreenDef } from '../shared/review-round.screen';
import { ReviewTakeBackScreenDef } from '../shared/review-take-back.screen';
import { ReviewWordsScreenDef } from '../shared/review-words.screen';
import { WriteRoundReviewsStoryDef } from '../write-round-reviews/write-round-reviews.story';

/** Отзывы одного окна: вход — карточка «На мне» и напоминание. */
export const WriteRoundStoryDef = StoryDef.define({
  name: 'writeFateReviews',
  label: 'Отзывы после потока',
  description:
    'Учёба студента в потоке кончилась: он и ментор пишут отзывы и нажимают «Готово».',
  hint: 'Напиши отзывы и нажми «Готово», пока окно открыто',
  callers: ['user'],
  goal: 'чтобы ментор, соученики и школа узнали, что было полезно и что мешало',
  start: ReviewRoundScreenDef,
  screens: [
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
  },
  leads: (): readonly AnyStoryDef[] => [WriteRoundReviewsStoryDef],
});
