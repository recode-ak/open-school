import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReadScopeReviewsStoryDef } from '../read-scope-reviews/read-scope-reviews.story';
import { ReviewHistoryScreenDef } from '../shared/review-history.screen';

/** Прежний текст отзыва: вход — карточка отзыва и сообщение о правке. */
export const ReadReviewHistoryStoryDef = StoryDef.define({
  name: 'readReviewHistory',
  label: 'Прежний текст отзыва',
  description:
    'Человек читает, что было в отзыве и в своём слове рядом с ним до правки или снятия.',
  hint: 'Посмотри, что было написано раньше',
  callers: ['user'],
  goal: 'чтобы видеть, что и когда в отзыве изменили',
  start: ReviewHistoryScreenDef,
  screens: [ReviewHistoryScreenDef],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [ReadScopeReviewsStoryDef],
});
