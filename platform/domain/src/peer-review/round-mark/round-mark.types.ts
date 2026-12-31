import type { EventOf } from 'dmg-core';
import type { RoundMarkEvents } from './round-mark.events';
import type { RoundMarkState } from './round-mark.state';

/** Что сказать о круге одному человеку: событие без id круга — его знает отметка. */
export type RoundTold = Omit<
  EventOf<typeof RoundMarkEvents.told>['payload'],
  'roundId'
>;

/** Кто не успел с «Готово»; id круга, как и выше, знает отметка. */
export type RoundMissed = Omit<
  EventOf<typeof RoundMarkEvents.missed>['payload'],
  'roundId'
>;

/** Всё, что говорят о закрытом круге. */
export type RoundNews = {
  readonly told: readonly RoundTold[];
  readonly missed: readonly RoundMissed[];
};

/** Кому напомнить в последний день; id круга, как и выше, знает отметка. */
export type RoundReminder = Omit<
  EventOf<typeof RoundMarkEvents.lastDay>['payload'],
  'roundId'
>;

/** Что случилось после закрытия: исправили отзыв или дописали рядом своё. */
export type RoundSequel = NonNullable<RoundMarkState['waiting']>[number];

/** Что сняли: отзыв — того автора о том адресате, своё слово — того человека. */
export type RoundTakenBack =
  | {
      readonly kind: 'revised';
      readonly recipientId: string;
      readonly authorId: string;
    }
  | { readonly kind: 'own_word'; readonly personId: string };
