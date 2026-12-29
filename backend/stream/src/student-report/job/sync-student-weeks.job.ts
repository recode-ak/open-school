import { RecordAppWeekUcDef } from '@o-scl/domain/reports/contract';
import {
  ReportWeeks,
  SchoolDay,
  type StreamModuleDef,
  SyncStudentWeeksJobDef,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import type { Trace } from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';
import type { ReportToSend } from '../student-report.types';
import { StudentReportsJob } from '../student-reports-job';

/** Записи о прошедшей неделе студентов: с понедельника 0:00, без минут. */
export class SyncStudentWeeksJob extends StudentReportsJob<
  typeof SyncStudentWeeksJobDef
> {
  protected readonly period = 'week';

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStudentWeeksJobDef, deps, module);
  }

  protected spans(school: SchoolDay, at: Timestamp): ReportWeeks {
    return new ReportWeeks(school, at);
  }

  protected send({ about, day, span, words }: ReportToSend, trace: Trace) {
    const from = new SchoolDay(this.resolve.schoolZone).dayOf(span.from);
    const week = { ...about, from, to: day, text: words.text };
    return this.call(RecordAppWeekUcDef, week, this.caller, trace);
  }
}
