import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReadScopeReviewsStoryDef } from '../read-scope-reviews/read-scope-reviews.story';
import { ReviewOwnWordScreenDef } from '../shared/review-own-word.screen';

/** Своё слово адресата: вход — карточка отзыва о нём. */
export const SayOwnReviewWordStoryDef = StoryDef.define({
  name: 'sayOwnReviewWord',
  label: 'Своё слово рядом с отзывами',
  description:
    'Тот, о ком написали отзывы, дописывает своё, исправляет или снимает его.',
  hint: 'Добавь своё рядом с отзывами о тебе',
  callers: ['user'],
  goal: 'чтобы рядом с отзывами было видно и моё слово',
  start: ReviewOwnWordScreenDef,
  screens: [ReviewOwnWordScreenDef],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [ReadScopeReviewsStoryDef],
});
