import type { SchoolDay } from '../school-day';
import type { PauseEnded } from './study-pauses.types';

/**
 * Ответ действия студента, кончившего паузу (начало и возврат занятия), —
 * для операции: конец паузы по сроку → её последний день школы. Зону знает
 * только UC, поэтому перевод — у него, одним правилом на оба действия.
 */
export class PauseEndedAnswer {
  constructor(private readonly day: SchoolDay) {}

  /** Ответ с последним днём кончившейся паузы; паузы не было — без `pauseEnded`. */
  of<T extends object>(
    answer: T & { readonly pauseEnded?: PauseEnded },
  ): Omit<T, 'pauseEnded'> & { readonly pauseEnded?: { lastDay: string } } {
    const { pauseEnded, ...rest } = answer;
    if (pauseEnded === undefined) return rest;
    return {
      ...rest,
      pauseEnded: { lastDay: this.day.lastDayBefore(pauseEnded.until) },
    };
  }
}
