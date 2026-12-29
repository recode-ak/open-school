import {
  EraseReportUcDef,
  RecordAppReportUcDef,
} from '@o-scl/domain/reports/contract';
import {
  ReportDays,
  type SchoolDay,
  type StreamModuleDef,
  type StudentReportAr,
  SyncStudentReportsJobDef,
} from '@o-scl/domain/stream';
import { type DomainError, err, type Result, type Timestamp } from 'dmg-core';
import type { JobReport, JobRun, Trace, UnitOfWork } from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';
import { ReportRefusal } from '../../study-day/report-refusal';
import type { ReportToSend } from '../student-report.types';
import { StudentReportsJob } from '../student-reports-job';

/**
 * Записи о вчерашнем дне студентов. Первыми — просьбы стереть из `v0.39.0`
 * (уборка — D-DEBT-61).
 */
export class SyncStudentReportsJob extends StudentReportsJob<
  typeof SyncStudentReportsJobDef,
  StreamDeps
> {
  protected readonly period = 'day';

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStudentReportsJobDef, deps, module);
  }

  protected override async run(job: JobRun): Promise<JobReport> {
    const erased = await job.forEach(
      await this.awaiting('erasing'),
      (record, uow) => this.erase(record, uow, job),
    );
    const written = await super.run(job);
    return {
      processed: erased.processed + written.processed,
      failed: erased.failed + written.failed,
    };
  }

  protected spans(school: SchoolDay, at: Timestamp): ReportDays {
    return new ReportDays(school, at);
  }

  protected send({ about, day, words }: ReportToSend, trace: Trace) {
    const report = { ...about, day, ...words };
    return this.call(RecordAppReportUcDef, report, this.caller, trace);
  }

  private async erase(
    record: StudentReportAr,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const res = await this.call(
      EraseReportUcDef,
      { reportId: record.uuid },
      this.caller,
      job.trace,
    );
    if (!res.ok) {
      const refusal = new ReportRefusal(res.error);
      refusal.throwIfSilent();
      if (!refusal.isMissing()) return err(res.error);
    }
    return this.settle(record, 'erased', uow);
  }
}
