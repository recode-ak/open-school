import {
  AnswerErrors,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ReviseAnswerUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ReviewTextSchema } from '../../review/review.state';
import { RoundMarkArDef } from '../round-mark.ar';
import { RoundMarkEvents } from '../round-mark.events';

/**
 * «Исправить» после «Готово». Право проверяет polis: чужая строка для него —
 * `ANSWER_NOT_ASKED`, поэтому здесь `allowAll`. Своя операция нужна ради
 * сообщения: событий о правке polis не шлёт, а в ответе называет всех, о ком
 * сказано, — чей отзыв правили, знает только школа.
 */
export const ReviseReviewUcDef = UseCaseDef.define({
  name: 'reviseReview',
  label: 'Исправить отзыв',
  description:
    'Автор меняет текст отправленного отзыва в polis; прежний текст остаётся виден. Круг закрыт — адресату этого отзыва сообщают, ночью — утром. Повтор безвреден: changed: false, и сообщения нет.',
  type: 'command',
  aggregate: RoundMarkArDef,
  callers: ['user'],
  policy: allowAll,
  calls: [GetMyAnswerUcDef, ReviseAnswerUcDef, GetRoundUcDef],
  input: v.object({
    askedId: F.uuid('строки спрошенного: по ней открывают его ответ'),
    recipientId: F.uuid('того, о ком отзыв'),
    text: v.pipe(
      F.sensitive(ReviewTextSchema),
      v.description('Новый текст отзыва'),
    ),
  }),
  output: v.object({
    changed: F.boolean('Изменился ли текст; false — так и было'),
  }),
  errors: [
    AnswerErrors.NOT_ASKED,
    AnswerErrors.NOT_FINISHED,
    AnswerErrors.ERASED,
    AnswerErrors.OFF_PATH,
    AnswerErrors.TOO_LONG,
    // Лист отзыва собирает школа: этих отказов человек не увидит
    AnswerErrors.NO_SUCH_OPTION,
    AnswerErrors.DOES_NOT_FIT,
    AnswerErrors.REQUIRED,
    RoundErrors.NOT_FOUND,
  ],
  emits: [RoundMarkEvents.revised],
});
