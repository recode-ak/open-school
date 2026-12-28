import type { LocalZone } from '@o-scl/kernel';
import type { Timestamp } from 'dmg-core';

/** Час школы, с которого закрывают истёкшие дела. */
const FROM = '09:00';
/** С этого часа — уже нет. */
const UNTIL = '21:00';

/**
 * Когда сверка закрывает дела истёкших окон: закрытие шлёт человеку «Окно
 * отзывов закрылось», а ночью людям не пишут. Ночное ждёт девяти утра.
 *
 * @see ./expiry-hours.test.ts
 */
export class ExpiryHours {
  constructor(private readonly zone: LocalZone) {}

  has(at: Timestamp): boolean {
    const time = this.zone.formatInput(at).slice('YYYY-MM-DDT'.length);
    return time >= FROM && time < UNTIL;
  }
}
