import {
  AnswerErrors,
  GetRoundUcDef,
  RoundErrors,
  SayOwnWordUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { RoundMarkArDef } from '../round-mark.ar';
import { RoundMarkEvents } from '../round-mark.events';
import { OwnWordTextSchema } from '../round-mark.fields';

/**
 * «Ответить» на отзывы о себе. Сказал ли о человеке кто-то другой, проверяет polis,
 * поэтому здесь `allowAll`. Своя операция нужна ради сообщения авторам: событий о
 * слове polis не шлёт. Снятия в школе нет (D-OS-30).
 */
export const SayOwnReviewWordUcDef = UseCaseDef.define({
  name: 'sayOwnReviewWord',
  label: 'Ответить на отзывы о себе',
  description:
    'Тот, о ком в закрытом круге написали, отвечает — одним своим словом на все отзывы круга; новое сменяет прежнее. Авторам отзывов о новом слове сообщают, ночью — утром. Повтор безвреден: changed: false, и сообщения нет.',
  type: 'command',
  aggregate: RoundMarkArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  calls: [GetRoundUcDef, SayOwnWordUcDef],
  input: v.object({
    roundId: F.uuid('круга в polis'),
    text: v.pipe(F.sensitive(OwnWordTextSchema), v.description('Своё слово')),
  }),
  output: v.object({
    changed: F.boolean('Изменилось ли слово; false — так и было'),
  }),
  errors: [
    RoundErrors.NOT_FOUND,
    RoundErrors.STILL_OPEN,
    RoundErrors.NOTHING_ABOUT_YOU,
    AnswerErrors.TOO_LONG,
  ],
  // Утренний проход ещё не шёл — вместе с новым уходит и ждавшее с ночи
  emits: [RoundMarkEvents.revised, RoundMarkEvents.ownWord],
});
