import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import type { DaySpan } from './study-day.types';
import { WEEK_SUMMARY_HOUR, WEEK_SUMMARY_UNTIL_HOUR } from './study-week.const';

const WEEK_DAYS = 7;

/**
 * Прошедшая неделя школы и отрезки её счёта. Они зависят только от
 * понедельника: прогон в 9:00 и догон в 20:00 считают одну неделю. Сводки
 * говорят о ней в понедельник с 9:00 до 21:00, записи в polis — с 0:00 и до
 * следующего понедельника.
 *
 * @see ./study-week.test.ts
 */
export class StudyWeek {
  /** Понедельник после недели, `ГГГГ-ММ-ДД`: день сводок и отметок о ней. */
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

  /** `at` — любой момент понедельника после недели. */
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

  /** Неделя, о которой пора слать сводки в момент `at`; не пора — `undefined`. */
  static at(at: Timestamp, school: SchoolDay): StudyWeek | undefined {
    const week = StudyWeek.endedBefore(at, school);
    return at >= school.hourOf(week.monday, WEEK_SUMMARY_HOUR) &&
      at < school.hourOf(week.monday, WEEK_SUMMARY_UNTIL_HOUR)
      ? week
      : undefined;
  }

  /** Последняя неделя, которая к моменту `at` кончилась. */
  static endedBefore(at: Timestamp, school: SchoolDay): StudyWeek {
    return new StudyWeek(school, school.startOfWeek(at));
  }

  /** Неделя, которая кончилась днём `day`; не день — `undefined`. */
  static ofLastDay(day: string, school: SchoolDay): StudyWeek | undefined {
    const sunday = school.startOf(day);
    return sunday === undefined
      ? undefined
      : new StudyWeek(school, school.startOfDayAfter(sunday, 1));
  }

  /** День школы, в который попадает момент. */
  dayOf(at: Timestamp): string {
    return this.school.dayOf(at);
  }
}
