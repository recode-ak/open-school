import type { Timestamp } from 'dmg-core';
import {
  INACTIVITY_SWEEP_AT,
  INACTIVITY_SWEEP_UNTIL,
} from './student/student.types';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Миг, на который решает обход простоя, — сегодняшние 9:00 по школе, в какой бы
 * час до 21:00 ни прошёл прогон: polis молчал в девять — человека предупредят в
 * тот же день, а удачный прогон оставил отметки, и следующие молчат.
 *
 * @see ./idle-sweep-time.test.ts
 */
export class IdleSweepTime {
  constructor(private readonly at: Timestamp) {}

  /** `undefined` — ещё рано или уже поздно беспокоить людей. */
  slot(): Timestamp | undefined {
    const midnight = this.at - (this.at % DAY_MS);
    const from = midnight + INACTIVITY_SWEEP_AT.hour * HOUR_MS;
    const until = midnight + INACTIVITY_SWEEP_UNTIL.hour * HOUR_MS;
    return this.at >= from && this.at < until ? from : undefined;
  }
}
