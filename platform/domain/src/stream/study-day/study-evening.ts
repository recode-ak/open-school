import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import { AVERAGE_DAYS, SUMMARY_HOUR } from './study-day.const';
import type { DaySpan } from './study-day.types';

/**
 * Вечер сводок — с 22:00 до полуночи по школе — и отрезки, по которым считается
 * его день. Отрезки зависят только от дня: прогон в 22:00 и повтор в 23:40
 * берут те же шаги. Минуты открытого занятия считаются до его `lastActionAt`,
 * поэтому к повтору их может стать больше.
 *
 * @see ./study-evening.test.ts
 */
export class StudyEvening {
  private constructor(
    private readonly school: SchoolDay,
    /** День школы — `ГГГГ-ММ-ДД`. */
    readonly day: string,
    /** Сегодня от полуночи до 22:00. */
    readonly today: DaySpan,
    /** Вчера целиком: сделанное после вчерашней сводки — тоже вчерашнее. */
    readonly yesterday: DaySpan,
    /** Прошлые дни для среднего, от вчерашнего к давним, целиком. */
    readonly pastDays: readonly DaySpan[],
  ) {}

  /**
   * Вечер момента `at`; до 22:00 — `undefined`. После полуночи — тоже: это
   * уже следующий день, вчерашнюю сводку ночью не шлём.
   */
  static at(at: Timestamp, school: SchoolDay): StudyEvening | undefined {
    const day = school.dayOf(at);
    const summaryAt = school.hourOf(day, SUMMARY_HOUR);
    if (at < summaryAt) return undefined;
    const start = school.startOfDayAfter(at, 0);
    return new StudyEvening(
      school,
      day,
      { from: start, to: summaryAt },
      { from: school.startOfDayAfter(at, -1), to: start },
      Array.from({ length: AVERAGE_DAYS }, (_, ago) => ({
        from: school.startOfDayAfter(at, -ago - 1),
        to: school.startOfDayAfter(at, -ago),
      })),
    );
  }

  /** День школы, в который попадает момент. */
  dayOf(at: Timestamp): string {
    return this.school.dayOf(at);
  }
}
