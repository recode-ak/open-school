import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Отметка о круге отзывов: id — id круга в polis. Ни слов, ни людей здесь нет —
 * они в polis.
 */
export const RoundMarkState = v.object({
  ...BaseEntityFields,
  toldAt: v.optional(F.timestamp('когда сказали тем, о ком написали')),
  remindedAt: v.optional(F.timestamp('когда напомнили не закончившим')),
});

export type RoundMarkState = v.InferOutput<typeof RoundMarkState>;
