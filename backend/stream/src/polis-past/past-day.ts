import type { Timestamp } from 'dmg-core';
import type { PastDay } from './polis-past.types';

/** День прошлого события, по UTC. Функция: значение без поведения. */
export function pastDay(at: Timestamp, isApproximate = false): PastDay {
  return {
    day: new Date(at).toISOString().slice(0, 10),
    ...(isApproximate && { approximate: true }),
    imported: true,
  };
}
