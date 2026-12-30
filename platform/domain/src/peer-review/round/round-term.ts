import type { Timestamp } from 'dmg-core';
import {
  DAY_MS,
  type ExpiryHours,
  REVIEW_WINDOW_DAYS,
} from '../review-campaign';

/**
 * Срок круга отзывов: столько же дней, сколько у окна, а конец — днём, потому что
 * о нём людям пишут сразу.
 *
 * @see ./round-term.test.ts
 */
export class RoundTerm {
  constructor(private readonly hours: ExpiryHours) {}

  endsAt(openedAt: Timestamp): Timestamp {
    return this.hours.nearest(
      openedAt + REVIEW_WINDOW_DAYS.streamFate * DAY_MS,
    );
  }

  /**
   * Пора напомнить: до конца не больше суток, и сейчас день. Конец дневной,
   * поэтому дневные часы в эти сутки есть всегда.
   */
  isLastDay(expiresAt: Timestamp, at: Timestamp): boolean {
    return at >= expiresAt - DAY_MS && at < expiresAt && this.hours.has(at);
  }
}
