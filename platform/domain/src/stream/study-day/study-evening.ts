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
    /** День школы — `ГГГГ-ММ-ДД`. */
    readonly day: string,
    /** Прошлый день школы. */
    readonly yesterday: string,
    /** Сегодня от полуночи до 22:00. */
    readonly today: DaySpan,
    /** Вчера до 22:00 — то, о чём говорила вчерашняя сводка. */
    readonly yesterdayBeforeSummary: DaySpan,
    /** Вчера после 22:00. */
    readonly yesterdayLate: DaySpan,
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
    const yesterdayStart = school.startOfDayAfter(at, -1);
    const yesterday = school.dayOf(yesterdayStart);
    const lastSummaryAt = school.hourOf(yesterday, SUMMARY_HOUR);
    return new StudyEvening(
      day,
      yesterday,
      { from: start, to: summaryAt },
      { from: yesterdayStart, to: lastSummaryAt },
      { from: lastSummaryAt, to: start },
      Array.from({ length: AVERAGE_DAYS }, (_, ago) => ({
        from: school.startOfDayAfter(at, -ago - 1),
        to: school.startOfDayAfter(at, -ago),
      })),
    );
  }

  /** Вчера целиком. */
  get yesterdayWhole(): DaySpan {
    return { from: this.yesterdayBeforeSummary.from, to: this.today.from };
  }
}
