import type { EventOf } from 'dmg-core';
import type { RoundMarkEvents } from './round-mark.events';

/** Что сказать одному человеку: событие без id круга — его знает отметка. */
export type RoundTold = Omit<
  EventOf<typeof RoundMarkEvents.told>['payload'],
  'roundId'
>;
