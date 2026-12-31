import {
  AnswerErrors,
  EraseOwnWordUcDef,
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
 * «Дописать своё» рядом с отзывами о себе и «Снять» его. Сказал ли о человеке
 * кто-то другой, проверяет polis, поэтому здесь `allowAll`. Своя операция нужна
 * ради сообщения авторам: событий о слове polis не шлёт, а снятое до утра слово
 * сообщения не даёт.
 */
export const SayOwnReviewWordUcDef = UseCaseDef.define({
  name: 'sayOwnReviewWord',
  label: 'Дописать своё к отзывам',
  description:
    'Тот, о ком в закрытом круге написали, ставит рядом своё слово — одно на все отзывы круга; новое сменяет прежнее, а прежнее остаётся видно. Слово можно снять. Авторам отзывов о новом слове сообщают, ночью — утром; о снятии не сообщают. Повтор безвреден: changed: false, и сообщения нет.',
  type: 'command',
  aggregate: RoundMarkArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  calls: [GetRoundUcDef, SayOwnWordUcDef, EraseOwnWordUcDef],
  input: v.object({
    roundId: F.uuid('круга в polis'),
    text: v.pipe(
      F.sensitive(v.nullable(OwnWordTextSchema)),
      v.description('Своё слово; null — снять'),
    ),
  }),
  output: v.object({
    changed: F.boolean('Изменилось ли слово; false — так и было'),
  }),
  errors: [
    RoundErrors.NOT_FOUND,
    RoundErrors.STILL_OPEN,
    RoundErrors.NOTHING_ABOUT_YOU,
    RoundErrors.NO_OWN_WORD,
    AnswerErrors.TOO_LONG,
  ],
  // Утренний проход ещё не шёл — вместе с новым уходит и ждавшее с ночи
  emits: [RoundMarkEvents.revised, RoundMarkEvents.ownWord],
});
