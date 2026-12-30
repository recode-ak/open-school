import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { ListStreamCardsUcDef } from '@o-scl/domain/stream/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import {
  ReviewAsSchema,
  ReviewsOffset,
  SchoolReviewsVo,
} from '../../round/school-review.types';
import { RoundMarkArDef } from '../round-mark.ar';

/**
 * Отзывы о человеке из кругов polis — для агента. Самому агенту чтения polis не
 * открыты: в них есть и чужие компании, поэтому ищем только в полисах потоков
 * школы. `allowAll`: тексты отзывов видит любой пользователь, а кто спросил,
 * ответа не меняет.
 */
export const ListPersonReviewsUcDef = UseCaseDef.define({
  name: 'listPersonReviews',
  label: 'Отзывы о человеке',
  description:
    'Что о человеке написали в потоках школы, когда он или соученик закончил учёбу: кто, когда, по какому поводу и сколько ответило. Только из закрытых кругов: пока круг открыт, его отзывов не видит никто. Имена — отдельным чтением. Длинный список — страницами.',
  type: 'query',
  aggregate: RoundMarkArDef,
  callers: ['user'],
  policy: allowAll,
  calls: [ListStreamCardsUcDef, ListPersonAnswersUcDef],
  input: v.object({
    userId: F.uuid('человека, отзывы о котором нужны'),
    as: v.pipe(
      v.optional(ReviewAsSchema),
      v.description('Только отзывы о нём в этой роли; нет — в любой'),
    ),
    offset: ReviewsOffset,
  }),
  output: SchoolReviewsVo,
  errors: [],
});
