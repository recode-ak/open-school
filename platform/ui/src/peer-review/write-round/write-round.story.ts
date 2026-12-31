import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReviewGuideScreenDef } from '../shared/review-guide.screen';
import { ReviewRoundScreenDef } from '../shared/review-round.screen';
import { ReviewWordsScreenDef } from '../shared/review-words.screen';
import { WriteRoundReviewsStoryDef } from '../write-round-reviews/write-round-reviews.story';

/** Отзывы одного окна: вход — карточка «На мне» и свой отзыв при чтении. */
export const WriteRoundStoryDef = StoryDef.define({
  name: 'writeFateReviews',
  label: 'Отзывы после потока',
  description:
    'Учёба студента в потоке кончилась: он пишет о менторе, ментор — о нём, затем студент, если хочет, — о соучениках, по одному. Написанное редактируют в любой день.',
  hint: 'Напиши отзыв, пока окно открыто',
  callers: ['user'],
  goal: 'чтобы ментор, соученики и школа узнали, что было полезно и что мешало',
  start: ReviewWordsScreenDef,
  screens: [ReviewWordsScreenDef, ReviewRoundScreenDef, ReviewGuideScreenDef],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [WriteRoundReviewsStoryDef],
});
