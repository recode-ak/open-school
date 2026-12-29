import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import type { DaySpan } from './study-day.types';
import { WEEK_SUMMARY_HOUR, WEEK_SUMMARY_UNTIL_HOUR } from './study-week.const';

const WEEK_DAYS = 7;

/**
 * Прошедшая неделя, о которой говорят в понедельник с 9:00 до 21:00 по школе, и
 * отрезки её счёта. Они зависят только от понедельника: прогон в 9:00 и догон
 * в 20:00 считают одну неделю.
 *
 * @see ./study-week.test.ts
 */
export class StudyWeek {
  /** День отправки — понедельник после недели, `ГГГГ-ММ-ДД`. */
  readonly monday: string;
  readonly firstDay: string;
  readonly lastDay: string;
  /** Неделя целиком. */
  readonly span: DaySpan;
  /** Неделя перед ней. */
  readonly before: DaySpan;
  /** Дни недели по порядку. */
  readonly days: readonly DaySpan[];
  /** Дни недели перед ней. */
  readonly daysBefore: readonly DaySpan[];

  private constructor(
    private readonly school: SchoolDay,
    at: Timestamp,
  ) {
    const start = (days: number) => school.startOfDayAfter(at, days);
    const week = (first: number) =>
      Array.from({ length: WEEK_DAYS }, (_, n) => ({
        from: start(first + n),
        to: start(first + n + 1),
      }));
    this.span = { from: start(-WEEK_DAYS), to: start(0) };
    this.before = { from: start(-2 * WEEK_DAYS), to: this.span.from };
    this.days = week(-WEEK_DAYS);
    this.daysBefore = week(-2 * WEEK_DAYS);
    this.monday = school.dayOf(at);
    this.firstDay = school.dayOf(this.span.from);
    this.lastDay = school.lastDayBefore(this.span.to);
  }

  /** Неделя, о которой пора говорить в момент `at`; не пора — `undefined`. */
  static at(at: Timestamp, school: SchoolDay): StudyWeek | undefined {
    const yesterday = school.startOfDayAfter(at, -1);
    if (school.weekNumber(at) === school.weekNumber(yesterday)) {
      return undefined;
    }
    const day = school.dayOf(at);
    return at >= school.hourOf(day, WEEK_SUMMARY_HOUR) &&
      at < school.hourOf(day, WEEK_SUMMARY_UNTIL_HOUR)
      ? new StudyWeek(school, at)
      : undefined;
  }

  /** День школы, в который попадает момент. */
  dayOf(at: Timestamp): string {
    return this.school.dayOf(at);
  }
}
