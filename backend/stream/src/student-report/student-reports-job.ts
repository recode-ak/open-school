import {
  type ReportPeriod,
  type ReportSettlement,
  type ReportSpans,
  SchoolDay,
  type StreamAr,
  StudentReportAr,
  StudentWorkDqs,
} from '@o-scl/domain/stream';
import {
  type AnyJobDef,
  type DomainError,
  err,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import type { StreamDeps } from '../stream.module';
import { ReportRefusal } from '../study-day/report-refusal';
import { StudiedStreams } from '../study-day/studied-streams';
import { DailyWarning } from './daily-warning';
import type { DueReport, ReportToSend } from './student-report.types';
import { StudentReportPlaces } from './student-report-places';
import { StudentReportWords } from './student-report-words';

/** О чём запись — словами журнала. */
const ABOUT: Readonly<Record<ReportPeriod, string>> = {
  day: 'запись о дне студента',
  week: 'запись о неделе студента',
};

/**
 * Записи о студентах за один срок — день или неделю: в целях их учебных
 * проектов и в цели студента. Сначала повтор начатого — в ту же цель, даже если
 * студент вернулся и цель уже новая, — потом то, о чём пора. Порядок записи —
 * «начато» (своя UoW) → polis → подтверждение. Каждый поток читается, а каждая
 * запись пишется своим шагом. Наследник называет срок и операцию polis.
 */
export abstract class StudentReportsJob<
  D extends AnyJobDef,
  R extends StreamDeps,
> extends JobFromDef<D, R> {
  /** Прогонов за сутки — 144: об одном и том же говорим раз за день или неделю. */
  private readonly noGoal = new DailyWarning((data) =>
    this.resolve.app.logger.warn(
      this.ref.name,
      `${ABOUT[this.period]} сделать некуда: нет цели учебного проекта`,
      data,
    ),
  );

  protected abstract readonly period: ReportPeriod;

  /** Дни или недели записей на этот момент. */
  protected abstract spans(school: SchoolDay, at: Timestamp): ReportSpans;

  /** Вызов polis; повтор с тем же id — успех. */
  protected abstract send(
    report: ReportToSend,
    trace: Trace,
  ): Promise<Result<unknown, DomainError>>;

  protected async run(job: JobRun): Promise<JobReport> {
    const spans = this.spans(
      new SchoolDay(this.resolve.schoolZone),
      this.now(),
    );
    const awaiting = await this.awaiting('pending');
    const repeated = await job.forEach(awaiting, (record, uow) =>
      this.repeat(record, spans, uow, job),
    );
    const due: DueReport[] = [];
    const read = await job.forEach(
      await this.studied(spans),
      async (stream) => {
        due.push(...(await this.due(stream, spans)));
        return ok();
      },
    );
    const written = await job.forEach(due, (it, uow) =>
      this.write(it, uow, job),
    );
    // Прочитанные потоки не в счёт: пустой прогон в лог операций не идёт
    return {
      processed: repeated.processed + written.processed,
      failed: repeated.failed + read.failed + written.failed,
    };
  }

  /** Отметки своего срока, которые ждут polis в этом статусе. */
  protected async awaiting(
    status: 'pending' | 'erasing',
  ): Promise<StudentReportAr[]> {
    const awaiting = await this.resolve.studentReports.findAwaitingPolis();
    return awaiting.filter(
      (it) => it.period() === this.period && it.reportStatus() === status,
    );
  }

  protected settle(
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

  /** Потоки, где на этом отрезке могли заниматься; писать не о чем — никакие. */
  private async studied({ last }: ReportSpans): Promise<StreamAr[]> {
    return last === undefined
      ? []
      : new StudiedStreams(this.resolve.streams).since(last.span.from);
  }

  /** О ком в потоке пора записать: кого ещё нет и чей счёт полон. */
  private async due(
    stream: StreamAr,
    spans: ReportSpans,
  ): Promise<DueReport[]> {
    if (spans.last === undefined) return [];
    const { day, span } = spans.last;
    const known = await this.resolve.studentReports.findByDay(day);
    const students = await this.resolve.students.findByStream(stream.uuid);
    const due: DueReport[] = [];
    for (const student of students) {
      const studied = new StudentWorkDqs(stream, student);
      if (studied.awaitsStep(span) && spans.canHoldStudent(span)) continue;
      const projectIds = studied.projects(span).map((it) => it.projectId);
      const places = new StudentReportPlaces(student, this.period, day, known);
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
        due.push({ record, personId: student.view().userId, span, words });
      }
    }
    return due;
  }

  private async write(
    due: DueReport,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    // Отметка «начато» — до вызова polis: потерянный ответ повторится
    const begin = this.createUow(job.trace);
    begin.register(due.record, this.resolve.studentReports);
    const begun = await begin.commit();
    if (!begun.ok) return begun;
    return this.deliver(due, uow, job);
  }

  /** Повтор начатого: слова — заново по записи студента, цель — прежняя. */
  private async repeat(
    record: StudentReportAr,
    spans: ReportSpans,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const { studentId, streamId, day } = record.view();
    if (spans.isExpired(day)) {
      this.warn('так и не подтверждена polis — перестали повторять', record);
      return this.settle(record, 'skipped', uow);
    }
    const stream = await this.resolve.streams.findById(streamId);
    const student = await this.resolve.students.findById(studentId);
    const span = spans.spanOf(day);
    const words =
      stream &&
      student &&
      span &&
      new StudentReportWords(new StudentWorkDqs(stream, student), span).of(
        record,
      );
    // Поток, студент или его шаги пропали: слов взять неоткуда
    if (!words) {
      this.warn('не повторить: не нашлись поток, студент или шаги', record);
      return this.settle(record, 'skipped', uow);
    }
    const personId = student.view().userId;
    return this.deliver({ record, personId, span, words }, uow, job);
  }

  private async deliver(
    { record, personId, span, words }: DueReport,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const { uuid: reportId, streamId, goalId, day } = record.view();
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const about = { reportId, polisId, goalId, personId };
    const res = await this.send({ about, day, span, words }, job.trace);
    if (res.ok) return this.settle(record, 'sent', uow);
    const refusal = new ReportRefusal(res.error);
    refusal.throwIfSilent();
    const settlement = refusal.settlement();
    if (settlement === undefined) return err(res.error);
    if (settlement === 'skipped') {
      this.warn(`polis не принял: ${res.error.code}`, record);
    }
    return this.settle(record, settlement, uow);
  }

  private warn(what: string, record: StudentReportAr): void {
    const { studentId, streamId, projectId, goalId, day } = record.view();
    const message = `${ABOUT[this.period]}: ${what}`;
    this.resolve.app.logger.warn(this.ref.name, message, {
      studentId,
      streamId,
      ...(projectId && { projectId }),
      goalId,
      day,
    });
  }
}
