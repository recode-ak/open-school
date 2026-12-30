import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import {
  ReviewsOffset,
  SchoolReviewsVo,
} from '../../round/school-review.types';
import { RoundMarkArDef } from '../round-mark.ar';

/**
 * Отзывы потока из кругов polis — для агента. `allowAll` — как у отзывов о
 * человеке (`listPersonReviews`).
 */
export const ListStreamReviewsUcDef = UseCaseDef.define({
  name: 'listStreamReviews',
  label: 'Отзывы потока',
  description:
    'Что участники потока написали друг о друге: кто, о ком, когда, по какому поводу и сколько ответило. Только из закрытых кругов: пока круг открыт, его отзывов не видит никто. Имена — отдельным чтением. Длинный список — страницами.',
  type: 'query',
  aggregate: RoundMarkArDef,
  callers: ['user'],
  policy: allowAll,
  calls: [GetStreamMembersUcDef, ListPersonAnswersUcDef],
  input: v.object({ streamId: F.uuid('потока'), offset: ReviewsOffset }),
  output: SchoolReviewsVo,
  errors: [StreamErrors.NOT_FOUND],
});
