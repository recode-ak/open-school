import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ReviseAnswerUcDef,
  RoundErrors,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ReviewTextSchema } from '../../review/review.state';
import { RoundMarkArDef } from '../round-mark.ar';
import { RoundMarkEvents } from '../round-mark.events';

/**
 * Написать отзыв и отредактировать его — одно действие: записал — готово (D-OS-31).
 * Снятия в школе нет (D-OS-30). Право проверяет polis: чужая строка для него —
 * `ANSWER_NOT_ASKED`, поэтому здесь `allowAll`. Своя операция нужна ради
 * сообщения: событий о правке polis не шлёт, а в ответе называет всех, о ком
 * сказано, — чей отзыв правили, знает только школа.
 */
export const WriteReviewUcDef = UseCaseDef.define({
  name: 'writeReview',
  label: 'Написать или отредактировать отзыв',
  description:
    'Автор пишет отзыв в круге polis или меняет его текст. Первым — о менторе, у ментора о студенте: с ним ответ закончен, и пока его нет, о соучениках — отказ. Круг закрыт — о новом тексте адресату сообщают, ночью — утром. Повтор безвреден: changed: false, и сообщения нет.',
  type: 'command',
  aggregate: RoundMarkArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  calls: [
    GetMyAnswerUcDef,
    SaveAnswerUcDef,
    FinishAnswerUcDef,
    ReviseAnswerUcDef,
    GetRoundUcDef,
  ],
  input: v.object({
    askedId: F.uuid('строки спрошенного: по ней открывают его ответ'),
    recipientId: F.uuid('того, о ком отзыв'),
    text: v.pipe(F.sensitive(ReviewTextSchema), v.description('Текст отзыва')),
  }),
  output: v.object({
    changed: F.boolean('Изменился ли отзыв; false — так и было'),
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
    AnswerErrors.NOT_WHOLE,
    RoundErrors.CLOSED,
    RoundErrors.NOT_FOUND,
  ],
  // Утренний проход ещё не шёл — вместе с новым уходит и ждавшее с ночи
  emits: [RoundMarkEvents.revised, RoundMarkEvents.ownWord],
});
