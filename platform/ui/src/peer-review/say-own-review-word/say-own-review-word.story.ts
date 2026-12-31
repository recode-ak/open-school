import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReadScopeReviewsStoryDef } from '../read-scope-reviews/read-scope-reviews.story';
import { ReviewOwnWordScreenDef } from './review-own-word.screen';

/** Ответ адресата: вход — карточка отзыва о нём. */
export const SayOwnReviewWordStoryDef = StoryDef.define({
  name: 'sayOwnReviewWord',
  label: 'Ответ на отзывы',
  description:
    'Тот, о ком написали отзывы, отвечает на них или редактирует ответ.',
  hint: 'Ответь на отзывы о тебе',
  callers: ['user'],
  goal: 'чтобы рядом с отзывами был виден и мой ответ',
  start: ReviewOwnWordScreenDef,
  screens: [ReviewOwnWordScreenDef],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [ReadScopeReviewsStoryDef],
});
