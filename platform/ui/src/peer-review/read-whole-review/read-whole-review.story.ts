import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReadScopeReviewsStoryDef } from '../read-scope-reviews/read-scope-reviews.story';
import { WholeReviewScreenDef } from './whole-review.screen';

/** Отзыв целиком: вход — карточка, где ему не хватило места. */
export const ReadWholeReviewStoryDef = StoryDef.define({
  name: 'readWholeReview',
  label: 'Отзыв целиком',
  description:
    'Человек дочитывает отзыв или ответ на него, который не поместился на карточке.',
  hint: 'Дочитай то, что не поместилось',
  callers: ['user'],
  goal: 'чтобы прочесть отзыв до конца',
  start: WholeReviewScreenDef,
  screens: [WholeReviewScreenDef],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [ReadScopeReviewsStoryDef],
});
