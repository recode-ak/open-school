import {
  EraseReportUcDef,
  RecordAppReportUcDef,
  ReportErrors,
} from '@o-scl/domain/reports/contract';
import {
  REPORT_RETRY_DAYS,
  type ReportSettlement,
  SchoolDay,
  type StreamAr,
  StreamDayReport,
  type StreamModuleDef,
  StudyDayAr,
  StudyDayDqs,
  SyncStreamReportsJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors, type DomainError, err, ok, type Result } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  ServiceUnavailable,
  type UnitOfWork,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';
import { StreamDayReportId } from '../stream-day-report-id';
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
 * дней, дальше — пропуск и одна строка в журнале; просьбы стереть ждут без
 * срока. Конец урока, который ещё ждёт polis, держит запись о его дне: слов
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
    const school = new SchoolDay(this.resolve.schoolZone);
    const awaiting = await this.resolve.studyDays.findAwaitingPolis();
    const erased = await job.forEach(
      awaiting.filter((it) => it.reportStatus() === 'erasing'),
      (studyDay, uow) => this.erase(studyDay, uow, job),
    );
    // Потоки без дня к записи не в счёт: пустой прогон в лог операций не идёт
    let idle = 0;
    const written = await job.forEach(
      [
        ...(await this.yesterday(school)),
        ...awaiting
          .filter((it) => it.reportStatus() === 'pending')
          .map((it): Write => {
            const { streamId, day } = it.view();
            return { streamId, day, retry: true };
          }),
      ],
      async (due, uow) => {
        const outcome = await this.write(due, school, uow, job);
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

  /** Потоки, где вчера могли заниматься: идущие и завершённые не раньше. */
  private async yesterday(school: SchoolDay): Promise<Write[]> {
    const from = school.startOfDayAfter(this.now(), -1);
    const day = school.dayOf(from);
    const streams = this.resolve.streams;
    const running = await streams.findAll({ status: 'active' });
    const completed = await streams.findAll({ status: 'completed' });
    return [
      ...running,
      ...completed.filter((it) => (it.view().completedAt ?? 0) >= from),
    ].map((stream) => ({ streamId: stream.uuid, day, retry: false }));
  }

  /**
   * Слова о дне потока — заново по записям студентов: у себя их не держим.
   * `isEarly` — конец урока того дня ещё ждёт polis, и есть время подождать.
   */
  private async report(
    stream: StreamAr,
    school: SchoolDay,
    day: string,
  ): Promise<{ text?: string; isEarly: boolean }> {
    const from = school.startOf(day);
    if (from === undefined) return { isEarly: false };
    const span = { from, to: school.startOfDayAfter(from, 1) };
    const students = await this.resolve.students.findByStream(stream.uuid);
    const studied = new StudyDayDqs(stream, students);
    return {
      text: StreamDayReport.of(studied.workIn(span)),
      isEarly:
        studied.awaitsStep(span) &&
        StreamDayReport.canWait(span, this.now(), school),
    };
  }

  /** `idle` — писать нечего: день пуст, ещё неполон или о нём уже позаботились. */
  private async write(
    { streamId, day, retry }: Write,
    school: SchoolDay,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<'done' | 'idle', DomainError>> {
    const known = await this.studyDay(streamId, day);
    if (!retry && known?.reportStatus() !== undefined) return ok('idle');
    const oldest = school.dayOf(
      school.startOfDayAfter(this.now(), -REPORT_RETRY_DAYS),
    );
    if (retry && known && day < oldest) {
      this.resolve.app.logger.warn(
        this.ref.name,
        'итог дня так и не подтверждён polis — перестали повторять',
        { streamId, day },
      );
      return this.done(this.settle(known, 'skipped', uow));
    }
    const stream = await this.resolve.streams.findById(streamId);
    const report = stream && (await this.report(stream, school, day));
    if (report?.isEarly) return ok('idle');
    const text = report?.text;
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
      { reportId, polisId, day, text },
      this.caller,
      job.trace,
    );
    if (res.ok) return this.done(this.settle(record, 'sent', uow));
    const settlement = this.settlement(res.error);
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

  /** Чем кончается запись при отказе polis; `undefined` — повторить позже. */
  private settlement(error: DomainError): ReportSettlement | undefined {
    this.unlessSilent(error);
    // Наша запись уже лежит: слова не правим
    if (error.code === ReportErrors.ID_TAKEN.code) return 'sent';
    if (error.code === ReportErrors.ERASED.code) return 'erased';
    if (error.code === ReportErrors.DAY_LATE.code) return 'skipped';
    return undefined;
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
      this.unlessSilent(res.error);
      // Записи в polis нет — стирать нечего, и писать её больше не надо
      if (res.error.code !== ReportErrors.NOT_FOUND.code) return err(res.error);
    }
    return this.settle(studyDay, 'erased', uow);
  }

  /** polis молчит — запись ждёт следующего прогона, в журнале без стека. */
  private unlessSilent(error: DomainError): void {
    if (error.code === CoreErrors.SERVICE_UNAVAILABLE.code) {
      throw new ServiceUnavailable('polis');
    }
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
