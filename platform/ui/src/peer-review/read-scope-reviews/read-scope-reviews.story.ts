import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewStreamStoryDef } from '../../streams/view-stream/view-stream.story';
import { ReadWholeReviewStoryDef } from '../read-whole-review/read-whole-review.story';
import { SayOwnReviewWordStoryDef } from '../say-own-review-word/say-own-review-word.story';
import { WriteRoundStoryDef } from '../write-round/write-round.story';
import { ScopeReviewsScreenDef } from './scope-reviews.screen';

/**
 * Прочитать отзывы потока: один экран, возврат в карточку потока —
 * структурный переход, поэтому связь `leads` на `viewStream`; отзыв целиком,
 * правка своего и ответ — свои сторис. Входы — ссылка уведомления и код адреса.
 */
export const ReadScopeReviewsStoryDef = StoryDef.define({
  name: 'readScopeReviews',
  label: 'Отзывы потока',
  description:
    'Человек читает отзывы участников потока по одному — повод, кто кому и текст — и возвращается к потоку.',
  hint: 'Узнай, что участники потока пишут друг о друге',
  callers: ['user'],
  goal: 'чтобы увидеть, как участники потока оценивают учёбу и друг друга',
  start: ScopeReviewsScreenDef,
  screens: [ScopeReviewsScreenDef],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [
    ViewStreamStoryDef,
    ReadWholeReviewStoryDef,
    SayOwnReviewWordStoryDef,
    WriteRoundStoryDef,
  ],
});
