import { ReportWeeks, SchoolDay } from '@o-scl/domain/stream';
import type { AnyJobDef, Timestamp } from 'dmg-core';
import type { Trace } from 'dmg-core/app';
import type { AppWeeksDeps } from '../polis/app-weeks.types';
import type { ReportToSend } from './student-report.types';
import { StudentReportsJob } from './student-reports-job';

/**
 * Записи о прошедшей неделе студентов: с понедельника 0:00, без минут.
 * Описание приходит снаружи, пока его нет в домене.
 */
export class SyncStudentWeeksJob extends StudentReportsJob<
  AnyJobDef,
  AppWeeksDeps
> {
  protected readonly period = 'week';

  protected spans(school: SchoolDay, at: Timestamp): ReportWeeks {
    return new ReportWeeks(school, at);
  }

  protected send({ about, day, span, words }: ReportToSend, trace: Trace) {
    const from = new SchoolDay(this.resolve.schoolZone).dayOf(span.from);
    const week = { ...about, from, to: day, text: words.text };
    return this.resolve.appWeeks.record(week, trace);
  }
}
