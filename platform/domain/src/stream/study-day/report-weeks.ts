import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import { ReportDays } from './report-days';
import { FIRST_REPORT_WEEK } from './study-day.const';
import type { DaySpan, ReportSpan, ReportSpans } from './study-day.types';
import { StudyWeek } from './study-week';

/**
 * Недели записей в polis на момент прогона. Пишем о последней кончившейся и
 * повторяем до следующего понедельника; день записи — последний день недели.
 * Сроки — те же, что у дней (`ReportDays`): неделя кончается вместе со своим
 * воскресеньем.
 *
 * @see ./report-weeks.test.ts
 */
export class ReportWeeks implements ReportSpans {
  /** Неделя, о которой пора писать; первая ещё не кончилась — `undefined`. */
  readonly week: StudyWeek | undefined;
  readonly last: ReportSpan | undefined;
  private readonly days: ReportDays;

  constructor(
    private readonly school: SchoolDay,
    now: Timestamp,
  ) {
    this.days = new ReportDays(school, now);
    const week = StudyWeek.endedBefore(now, school);
    if (week.lastDay >= FIRST_REPORT_WEEK) {
      this.week = week;
      this.last = { day: week.lastDay, span: week.span };
    }
  }

  spanOf(lastDay: string): DaySpan | undefined {
    return StudyWeek.ofLastDay(lastDay, this.school)?.span;
  }

  /** Неделя перед этим понедельником; не день — `undefined`. */
  before(monday: string): StudyWeek | undefined {
    const at = this.school.startOf(monday);
    return at === undefined
      ? undefined
      : StudyWeek.endedBefore(at, this.school);
  }

  isExpired(lastDay: string): boolean {
    return this.days.isExpired(lastDay);
  }

  canHoldStream(span: DaySpan): boolean {
    return this.days.canHoldStream(span);
  }

  canHoldStudent(span: DaySpan): boolean {
    return this.days.canHoldStudent(span);
  }
}
