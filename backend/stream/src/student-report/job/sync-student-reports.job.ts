import {
  EraseReportUcDef,
  RecordAppReportUcDef,
} from '@o-scl/domain/reports/contract';
import {
  ReportDays,
  type ReportSettlement,
  SchoolDay,
  type StreamAr,
  type StreamModuleDef,
  StudentReportAr,
  StudentWorkDqs,
  SyncStudentReportsJobDef,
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
import { ReportRefusal } from '../../study-day/report-refusal';
import { StudiedStreams } from '../../study-day/studied-streams';
import { DailyWarning } from '../daily-warning';
import { StudentDayPlaces } from '../student-day-places';
import type { ReportWords } from '../student-report.types';
import { StudentReportWords } from '../student-report-words';

/** Запись, которую пора сделать: отметка, о ком и что сказать. */
type Write = {
  readonly record: StudentReportAr;
  readonly personId: string;
  readonly words: ReportWords;
};

/**
 * Записи о днях студентов: в целях их учебных проектов и в цели студента.
 * Сначала просьбы стереть из `v0.39.0` (уборка — D-DEBT-61), потом повтор
 * начатого — в ту же цель, даже если студент вернулся и цель уже новая, — и
 * вчерашний день. Порядок записи — «начато» (своя UoW) → polis →
 * подтверждение. Каждый поток читается, а каждая запись пишется своим шагом.
 */
export class SyncStudentReportsJob extends JobFromDef<
  typeof SyncStudentReportsJobDef,
  StreamDeps
> {
  /** Прогонов за сутки — 144: об одном и том же говорим раз в день. */
  private readonly noGoal = new DailyWarning((data) =>
    this.resolve.app.logger.warn(
      this.ref.name,
      'записывать день студента некуда: нет цели учебного проекта',
      data,
    ),
  );

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStudentReportsJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const days = new ReportDays(
      new SchoolDay(this.resolve.schoolZone),
      this.now(),
    );
    const awaiting = await this.resolve.studentReports.findAwaitingPolis();
    const erased = await job.forEach(
      awaiting.filter((it) => it.reportStatus() === 'erasing'),
      (record, uow) => this.erase(record, uow, job),
    );
    const repeated = await job.forEach(
      awaiting.filter((it) => it.reportStatus() === 'pending'),
      (record, uow) => this.repeat(record, days, uow, job),
    );
    const due: Write[] = [];
    const read = await job.forEach(
      await new StudiedStreams(this.resolve.streams).since(days.since),
      async (stream) => {
        due.push(...(await this.due(stream, days)));
        return ok();
      },
    );
    const written = await job.forEach(due, (it, uow) =>
      this.write(it, uow, job),
    );
    // Прочитанные потоки не в счёт: пустой прогон в лог операций не идёт
    return {
      processed: erased.processed + repeated.processed + written.processed,
      failed: erased.failed + repeated.failed + read.failed + written.failed,
    };
  }

  /** О ком в потоке пора записать за вчера: кого ещё нет и чей день полон. */
  private async due(stream: StreamAr, days: ReportDays): Promise<Write[]> {
    const day = days.yesterday;
    const span = days.spanOf(day);
    if (span === undefined) return [];
    const known = await this.resolve.studentReports.findByDay(day);
    const students = await this.resolve.students.findByStream(stream.uuid);
    const due: Write[] = [];
    for (const student of students) {
      const studied = new StudentWorkDqs(stream, student);
      if (studied.awaitsStep(span) && days.canHoldStudent(span)) continue;
      const projectIds = studied.projects(span).map((it) => it.projectId);
      const places = new StudentDayPlaces(student, day, known);
      // Цели нет — учёба в polis ещё не заведена: писать некуда
      for (const projectId of projectIds.filter((it) => !places.hasGoal(it))) {
        this.noGoal.warn(day, { studentId: student.uuid, projectId });
      }
      const said = new StudentReportWords(studied, span);
      for (const place of places.missing(projectIds)) {
        const created = StudentReportAr.create(place, this.now());
        if (!created.ok) continue;
        const record = created.value;
        const words = said.of(record);
        if (words === undefined) continue;
        due.push({ record, personId: student.view().userId, words });
      }
    }
    return due;
  }

  private async write(
    due: Write,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    // Отметка «начато» — до вызова polis: потерянный ответ повторится
    const begin = this.createUow(job.trace);
    begin.register(due.record, this.resolve.studentReports);
    const begun = await begin.commit();
    if (!begun.ok) return begun;
    return this.send(due, uow, job);
  }

  /** Повтор начатого: слова — заново по записи студента, цель — прежняя. */
  private async repeat(
    record: StudentReportAr,
    days: ReportDays,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const { studentId, streamId, day } = record.view();
    if (days.isExpired(day)) {
      this.warn(
        'запись о дне студента так и не подтверждена polis — перестали повторять',
        record,
      );
      return this.settle(record, 'skipped', uow);
    }
    const stream = await this.resolve.streams.findById(streamId);
    const student = await this.resolve.students.findById(studentId);
    const span = days.spanOf(day);
    const words =
      stream &&
      student &&
      span &&
      new StudentReportWords(new StudentWorkDqs(stream, student), span).of(
        record,
      );
    // Поток, студент или шаги того дня пропали: слов взять неоткуда
    if (!words) {
      this.warn(
        'запись о дне студента не повторить: не нашлись поток, студент или шаги дня',
        record,
      );
      return this.settle(record, 'skipped', uow);
    }
    const personId = student.view().userId;
    return this.send({ record, personId, words }, uow, job);
  }

  private async send(
    { record, personId, words }: Write,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const { uuid: reportId, streamId, goalId, day } = record.view();
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const res = await this.call(
      RecordAppReportUcDef,
      { reportId, polisId, goalId, personId, day, ...words },
      this.caller,
      job.trace,
    );
    if (res.ok) return this.settle(record, 'sent', uow);
    const refusal = new ReportRefusal(res.error);
    refusal.throwIfSilent();
    const settlement = refusal.settlement();
    if (settlement === undefined) return err(res.error);
    if (settlement === 'skipped') {
      this.warn(
        `polis не принял запись о дне студента: ${res.error.code}`,
        record,
      );
    }
    return this.settle(record, settlement, uow);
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

  private settle(
    record: StudentReportAr,
    settlement: ReportSettlement,
    uow: UnitOfWork,
  ): Result<void, never> {
    const settled = record.settleReport(settlement, this.now());
    if (settled.ok && settled.value === 'changed') {
      uow.register(record, this.resolve.studentReports);
    }
    return ok();
  }

  private warn(message: string, record: StudentReportAr): void {
    const { studentId, streamId, projectId, goalId, day } = record.view();
    this.resolve.app.logger.warn(this.ref.name, message, {
      studentId,
      streamId,
      ...(projectId && { projectId }),
      goalId,
      day,
    });
  }
}
