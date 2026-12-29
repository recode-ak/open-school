import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import { MINUTE_MS } from '../student/student.types';
import {
  REPORT_DEADLINE_HOUR,
  REPORT_INTERVAL_MINUTES,
  REPORT_RETRY_DAYS,
} from './study-day.const';
import type { DaySpan, ReportSpan, ReportSpans } from './study-day.types';

/**
 * Дни записей в polis на момент прогона: о каком дне пишем, до каких пор
 * повторяем и сколько ждём шаг, который polis ещё не подтвердил, — слов потом
 * не поправить.
 *
 * @see ./report-days.test.ts
 */
export class ReportDays implements ReportSpans {
  /** Вчерашний день. */
  readonly last: ReportSpan;

  constructor(
    private readonly school: SchoolDay,
    private readonly now: Timestamp,
  ) {
    const span = {
      from: school.startOfDayAfter(now, -1),
      to: school.startOfDayAfter(now, 0),
    };
    this.last = { day: school.dayOf(span.from), span };
  }

  /** Отрезок дня; не день — `undefined`. */
  spanOf(day: string): DaySpan | undefined {
    const from = this.school.startOf(day);
    return from === undefined
      ? undefined
      : { from, to: this.school.startOfDayAfter(from, 1) };
  }

  /** Начатую запись этого дня повторять уже поздно. */
  isExpired(day: string): boolean {
    const oldest = this.school.startOfDayAfter(this.now, -REPORT_RETRY_DAYS);
    return day < this.school.dayOf(oldest);
  }

  /**
   * Успеет ли записать поток и следующий прогон: в 5:00 polis уже собирает
   * свой итог, поэтому последний прогон до этого часа пишет, что есть.
   */
  canHoldStream({ to }: DaySpan): boolean {
    const next = this.school.dayOf(to);
    return this.isBefore(this.school.hourOf(next, REPORT_DEADLINE_HOUR));
  }

  /** Запись о студенте в итог polis не входит: ждёт, пока день — вчерашний. */
  canHoldStudent({ to }: DaySpan): boolean {
    return this.isBefore(this.school.startOfDayAfter(to, 1));
  }

  private isBefore(deadline: Timestamp): boolean {
    return this.now + REPORT_INTERVAL_MINUTES * MINUTE_MS < deadline;
  }
}
