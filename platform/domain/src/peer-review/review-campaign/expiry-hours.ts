import type { LocalZone } from '@o-scl/kernel';
import type { Timestamp } from 'dmg-core';
import { DAY_MS } from './constants';

/** Час школы, с которого закрывают истёкшие дела. */
const FROM = '09:00';
/** С этого часа — уже нет. */
const UNTIL = '21:00';

/** Длина дня в `formatInput`: дальше идёт время. */
const DAY_LENGTH = 'YYYY-MM-DD'.length;

/**
 * Дневные часы школы: ночью людям об отзывах не пишут, ночное ждёт девяти утра.
 * По ним сверка закрывает истёкшие дела, кончается срок круга и уходят события.
 *
 * @see ./expiry-hours.test.ts
 */
export class ExpiryHours {
  constructor(private readonly zone: LocalZone) {}

  has(at: Timestamp): boolean {
    const time = this.timeOf(at);
    return time >= FROM && time < UNTIL;
  }

  /** Днём — тот же миг, ночью — ближайшие девять утра. */
  nearest(at: Timestamp): Timestamp {
    if (this.has(at)) return at;
    const morning = this.timeOf(at) < FROM ? at : at + DAY_MS;
    const day = this.zone.formatInput(morning).slice(0, DAY_LENGTH);
    return this.zone.parseLocal(`${day}T${FROM}`) ?? at;
  }

  private timeOf(at: Timestamp): string {
    return this.zone.formatInput(at).slice(DAY_LENGTH + 1);
  }
}
