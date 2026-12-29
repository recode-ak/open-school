import {
  EraseReportUcDef,
  RecordAppReportUcDef,
} from '@o-scl/domain/reports/contract';
import {
  ReportDays,
  type ReportSettlement,
  SchoolDay,
  type StreamAr,
  StreamDayReport,
  type StreamModuleDef,
  StudyDayAr,
  StudyDayDqs,
  SyncStreamReportsJobDef,
} from '@o-scl/domain/stream';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type UnitOfWork,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';
import { ReportRefusal } from '../report-refusal';
import { StreamDayReportId } from '../stream-day-report-id';
import { StudiedStreams } from '../studied-streams';
import { StudyDayId } from '../study-day-id';

/** Итог дня, который пора записать в polis; `retry` — запись уже начата. */
type Write = {
  readonly streamId: string;
  readonly day: string;
  readonly retry: boolean;
};

/**
 * Записи о днях в «Отчётности» polis. Новые — о вчерашнем дне потоков, где
 * занимались; начатые и не подтверждённые повторяются `REPORT_RETRY_DAYS`
 * дней, дальше — пропуск и одна строка в журнале; просьбы стереть из `v0.39.0`
 * ждут без срока (уборка — D-DEBT-61). Конец урока, который ещё ждёт polis, держит запись о его дне: слов
 * потом не поправить. Порядок записи — «начато» (своя UoW) → polis → подтверждение.
 * Стирание идёт первым и потоков не читает: их сбой его не держит. Каждый
 * поток читается и пишется своим шагом.
 */
export class SyncStreamReportsJob extends JobFromDef<
  typeof SyncStreamReportsJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStreamReportsJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const days = new ReportDays(
      new SchoolDay(this.resolve.schoolZone),
      this.now(),
    );
    const awaiting = await this.resolve.studyDays.findAwaitingPolis();
    const erased = await job.forEach(
      awaiting.filter((it) => it.reportStatus() === 'erasing'),
      (studyDay, uow) => this.erase(studyDay, uow, job),
    );
    // Потоки без дня к записи не в счёт: пустой прогон в лог операций не идёт
    let idle = 0;
    const written = await job.forEach(
      [
        ...(await this.yesterday(days)),
        ...awaiting
          .filter((it) => it.reportStatus() === 'pending')
          .map((it): Write => {
            const { streamId, day } = it.view();
            return { streamId, day, retry: true };
          }),
      ],
      async (due, uow) => {
        const outcome = await this.write(due, days, uow, job);
        if (!outcome.ok) return outcome;
        if (outcome.value === 'idle') idle++;
        return ok();
      },
    );
    return {
      processed: erased.processed + written.processed - idle,
      failed: erased.failed + written.failed,
    };
  }

  /** Вчерашний день потоков, где могли заниматься. */
  private async yesterday(days: ReportDays): Promise<Write[]> {
    const studied = new StudiedStreams(this.resolve.streams);
    return (await studied.since(days.last.span.from)).map((stream) => ({
      streamId: stream.uuid,
      day: days.last.day,
      retry: false,
    }));
  }

  /**
   * Слова и минуты дня потока — заново по записям студентов: у себя их не держим.
   * `isEarly` — конец урока того дня ещё ждёт polis, и есть время подождать.
   */
  private async report(
    stream: StreamAr,
    days: ReportDays,
    day: string,
  ): Promise<{ text?: string; minutes?: number; isEarly: boolean }> {
    const span = days.spanOf(day);
    if (span === undefined) return { isEarly: false };
    const students = await this.resolve.students.findByStream(stream.uuid);
    const studied = new StudyDayDqs(stream, students);
    const report = new StreamDayReport(studied.workIn(span));
    return {
      text: report.text(),
      minutes: report.minutes(),
      isEarly: studied.awaitsStep(span) && days.canHoldStream(span),
    };
  }

  /** `idle` — писать нечего: день пуст, ещё неполон или о нём уже позаботились. */
  private async write(
    { streamId, day, retry }: Write,
    days: ReportDays,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<'done' | 'idle', DomainError>> {
    const known = await this.studyDay(streamId, day);
    if (!retry && known?.reportStatus() !== undefined) return ok('idle');
    if (retry && known && days.isExpired(day)) {
      this.resolve.app.logger.warn(
        this.ref.name,
        'итог дня так и не подтверждён polis — перестали повторять',
        { streamId, day },
      );
      return this.done(this.settle(known, 'skipped', uow));
    }
    const stream = await this.resolve.streams.findById(streamId);
    const report = stream && (await this.report(stream, days, day));
    if (report?.isEarly) return ok('idle');
    const { text, minutes } = report ?? {};
    if (!retry && text === undefined) return ok('idle');
    const found = known ? ok(known) : this.newDay(streamId, day);
    if (!found.ok) return found;
    const record = found.value;
    // Считать стало нечего (поток пропал): повторять нечем
    if (text === undefined) {
      return this.done(this.settle(record, 'skipped', uow));
    }
    const begun = await this.begin(record, job);
    if (!begun.ok) return begun;
    const reportId = StreamDayReportId.of(streamId, day);
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const res = await this.call(
      RecordAppReportUcDef,
      { reportId, polisId, day, text, ...(minutes && { minutes }) },
      this.caller,
      job.trace,
    );
    if (res.ok) return this.done(this.settle(record, 'sent', uow));
    const refusal = new ReportRefusal(res.error);
    refusal.throwIfSilent();
    const settlement = refusal.settlement();
    if (settlement === undefined) return err(res.error);
    if (settlement === 'skipped') {
      this.resolve.app.logger.warn(
        this.ref.name,
        `polis не принял итог дня: ${res.error.code}`,
        { streamId, day },
      );
    }
    return this.done(this.settle(record, settlement, uow));
  }

  private done(settled: Result<void, never>): Result<'done', never> {
    return settled.ok ? ok('done') : settled;
  }

  /** Отметка «начато» — до вызова polis: потерянный ответ повторится. */
  private async begin(
    record: StudyDayAr,
    job: JobRun,
  ): Promise<Result<unknown, DomainError>> {
    const marked = record.beginReport(this.now());
    if (!marked.ok || marked.value === 'unchanged') return marked;
    const uow = this.createUow(job.trace);
    uow.register(record, this.resolve.studyDays);
    return uow.commit();
  }

  private async erase(
    studyDay: StudyDayAr,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const { streamId, day } = studyDay.view();
    const reportId = StreamDayReportId.of(streamId, day);
    const res = await this.call(
      EraseReportUcDef,
      { reportId },
      this.caller,
      job.trace,
    );
    if (!res.ok) {
      const refusal = new ReportRefusal(res.error);
      refusal.throwIfSilent();
      if (!refusal.isMissing()) return err(res.error);
    }
    return this.settle(studyDay, 'erased', uow);
  }

  private settle(
    record: StudyDayAr,
    settlement: ReportSettlement,
    uow: UnitOfWork,
  ): Result<void, never> {
    const settled = record.settleReport(settlement, this.now());
    if (settled.ok && settled.value === 'changed') {
      uow.register(record, this.resolve.studyDays);
    }
    return ok();
  }

  private newDay(streamId: string, day: string) {
    const uuid = StudyDayId.of(streamId, day);
    return StudyDayAr.create({ uuid, streamId, day }, this.now());
  }

  private studyDay(streamId: string, day: string) {
    return this.resolve.studyDays.findById(StudyDayId.of(streamId, day));
  }
}
