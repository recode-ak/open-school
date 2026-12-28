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

/** Итог дня, который пора записать в polis; `studyDay` — если день заведён. */
type Write = {
  readonly kind: 'write';
  readonly streamId: string;
  readonly day: string;
  readonly text: string | undefined;
  readonly studyDay: StudyDayAr | undefined;
};

/** Запись, которую ментор попросил стереть. */
type Erase = { readonly kind: 'erase'; readonly studyDay: StudyDayAr };

/**
 * Записи о днях в «Отчётности» polis. Новые — о вчерашнем дне потоков, где
 * занимались; начатые и не подтверждённые повторяются `REPORT_RETRY_DAYS`
 * дней; просьбы стереть ждут без срока. Порядок записи — «начато» (своя UoW) →
 * polis → подтверждение. Потоки независимы, и стирание идёт после записей:
 * итог потока должен успеть в итог дня polis.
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
    const due: (Write | Erase)[] = [
      ...(await this.yesterday(school)),
      ...(await this.retries(school, awaiting)),
      ...awaiting
        .filter((it) => it.reportStatus() === 'erasing')
        .map((studyDay): Erase => ({ kind: 'erase', studyDay })),
    ];
    return job.forEach(due, (it, uow) =>
      it.kind === 'write' ? this.write(it, uow, job) : this.erase(it, uow, job),
    );
  }

  /** Потоки, чей вчерашний день ещё не начинали писать и есть что писать. */
  private async yesterday(school: SchoolDay): Promise<Write[]> {
    const from = school.startOfDayAfter(this.now(), -1);
    const day = school.dayOf(from);
    const streams = this.resolve.streams;
    const running = await streams.findAll({ status: 'active' });
    const completed = await streams.findAll({ status: 'completed' });
    const worked = [
      ...running,
      ...completed.filter((it) => (it.view().completedAt ?? 0) >= from),
    ];
    const due: Write[] = [];
    for (const stream of worked) {
      const studyDay = await this.studyDay(stream.uuid, day);
      if (studyDay?.reportStatus() !== undefined) continue;
      const text = await this.text(stream, school, day);
      if (text === undefined) continue;
      due.push({
        kind: 'write',
        streamId: stream.uuid,
        day,
        text,
        studyDay,
      });
    }
    return due;
  }

  private async retries(
    school: SchoolDay,
    awaiting: readonly StudyDayAr[],
  ): Promise<Write[]> {
    const oldest = school.dayOf(
      school.startOfDayAfter(this.now(), -REPORT_RETRY_DAYS),
    );
    const due: Write[] = [];
    for (const studyDay of awaiting) {
      const { streamId, day } = studyDay.view();
      if (studyDay.reportStatus() !== 'pending' || day < oldest) continue;
      const stream = await this.resolve.streams.findById(streamId);
      const text = stream && (await this.text(stream, school, day));
      due.push({ kind: 'write', streamId, day, text, studyDay });
    }
    return due;
  }

  /** Слова о дне потока — заново по записям студентов: у себя их не держим. */
  private async text(
    stream: StreamAr,
    school: SchoolDay,
    day: string,
  ): Promise<string | undefined> {
    const from = school.startOf(day);
    if (from === undefined) return undefined;
    const span = { from, to: school.startOfDayAfter(from, 1) };
    const students = await this.resolve.students.findByStream(stream.uuid);
    return StreamDayReport.of(new StudyDayDqs(stream, students).workIn(span));
  }

  private async write(
    { streamId, day, text, studyDay }: Write,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const found = studyDay ? ok(studyDay) : this.newDay(streamId, day);
    if (!found.ok) return found;
    const record = found.value;
    // Считать стало нечего (поток пропал): повторять нечем
    if (text === undefined) return this.settle(record, 'skipped', uow);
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
    if (res.ok) return this.settle(record, 'sent', uow);
    const settlement = this.settlement(res.error);
    if (settlement === undefined) return err(res.error);
    if (settlement === 'skipped') {
      this.resolve.app.logger.warn(
        this.ref.name,
        `polis не принял итог дня: ${res.error.code}`,
        { streamId, day },
      );
    }
    return this.settle(record, settlement, uow);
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
    { studyDay }: Erase,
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
