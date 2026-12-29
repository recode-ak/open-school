import type { Timestamp } from 'dmg-core';
import { DAY_MS, REMIND_AT, REMIND_UNTIL } from './task-mark/task-mark.types';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Миг, на который решает утренняя сводка, — сегодняшние 9:00 по школе, в какой
 * бы час до 21:00 ни прошёл прогон: polis молчал в девять — сводка придёт позже
 * в тот же день, а повтор увидит отметки того же мига и промолчит.
 *
 * @see ./reminder-time.test.ts
 */
export class ReminderTime {
  constructor(private readonly at: Timestamp) {}

  /** `undefined` — ещё рано или уже поздно беспокоить людей. */
  slot(): Timestamp | undefined {
    const midnight = this.at - (this.at % DAY_MS);
    const from = midnight + REMIND_AT.hour * HOUR_MS;
    const until = midnight + REMIND_UNTIL.hour * HOUR_MS;
    return this.at >= from && this.at < until ? from : undefined;
  }
}
