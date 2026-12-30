import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';
import { RoundMarkEvents } from './round-mark.events';

/** Что случилось с закрытым кругом: событие без id круга — его знает отметка. */
const RoundSequelVo = v.variant('kind', [
  v.object({
    kind: v.pipe(v.literal('revised'), v.description('Исправили отзыв')),
    ...v.omit(RoundMarkEvents.revised.payload, ['roundId']).entries,
  }),
  v.object({
    kind: v.pipe(v.literal('own_word'), v.description('Дописали рядом своё')),
    ...v.omit(RoundMarkEvents.ownWord.payload, ['roundId']).entries,
  }),
]);

/**
 * Отметка о круге отзывов: id — id круга в polis. Слов здесь нет, они в polis;
 * люди — только в `waiting` и только до утра.
 */
export const RoundMarkState = v.object({
  ...BaseEntityFields,
  toldAt: v.optional(F.timestamp('когда сказали тем, о ком написали')),
  remindedAt: v.optional(F.timestamp('когда напомнили не закончившим')),
  waiting: v.pipe(
    v.optional(v.array(RoundSequelVo)),
    v.description(
      'О чём сказать утром: ночью исправили отзыв или дописали своё; нет — всё сказано',
    ),
  ),
});

export type RoundMarkState = v.InferOutput<typeof RoundMarkState>;
