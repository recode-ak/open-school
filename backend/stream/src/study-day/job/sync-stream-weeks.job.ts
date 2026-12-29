import { RecordAppWeekUcDef } from '@o-scl/domain/reports/contract';
import {
  type ReportSettlement,
  ReportWeeks,
  SchoolDay,
  type StreamAr,
  type StreamModuleDef,
  StreamWeekReport,
  StudyDayAr,
  type StudyWeek,
  StudyWeekDqs,
  SyncStreamWeeksJobDef,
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
import { DailyWarning } from '../../student-report/daily-warning';
import { ReportRefusal } from '../report-refusal';
import { StreamWeekReportId } from '../stream-week-report-id';
import { StudiedStreams } from '../studied-streams';
import { StudyDayId } from '../study-day-id';

/** Неделя потока, которую пора записать: отметка — в понедельнике после неё. */
type DueWeek = {
  readonly monday: StudyDayAr;
  readonly week: StudyWeek;
  readonly text: string;
};

/**
 * Записи о неделях групп: повтор начатого, потом прошедшая неделя потоков, где
 * занимались. Порядок записи — «начато» (своя UoW) → polis → подтверждение.
 * Конец урока, который ждёт polis, держит неделю до 5:00: слов потом не
 * поправить. Каждый поток читается и пишется своим шагом.
 */
export class SyncStreamWeeksJob extends JobFromDef<
  typeof SyncStreamWeeksJobDef,
  StreamDeps
> {
  /** За обязательностью записи следит школа: о пустой неделе — строка. */
  private readonly idle = this.onceAWeek(
    'недели группы в polis не будет: никто не занимался',
  );
  private readonly awaiting = this.onceAWeek(
    'недели группы в polis пока нет: конец урока ждёт polis',
  );

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStreamWeeksJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const weeks = new ReportWeeks(
      new SchoolDay(this.resolve.schoolZone),
      this.now(),
    );
    const repeated = await job.forEach(
      await this.resolve.studyDays.findWeeksAwaitingPolis(),
      (monday, uow) => this.repeat(monday, weeks, uow, job),
    );
    const due: DueWeek[] = [];
    const read = await job.forEach(
      await this.studied(weeks),
      async (stream) => {
        due.push(...(await this.due(stream, weeks)));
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

  private async studied({ week }: ReportWeeks): Promise<StreamAr[]> {
    return week === undefined
      ? []
      : new StudiedStreams(this.resolve.streams).since(week.span.from);
  }

  /** Неделя потока, если о ней ещё не писали, счёт полон и есть о чём. */
  private async due(stream: StreamAr, weeks: ReportWeeks): Promise<DueWeek[]> {
    const { week } = weeks;
    if (week === undefined) return [];
    const uuid = StudyDayId.of(stream.uuid, week.monday);
    const known = await this.resolve.studyDays.findById(uuid);
    if (known?.weekReportStatus() !== undefined) return [];
    const studied = await this.count(stream);
    const awaitsStep = studied.awaitsStep(week);
    if (awaitsStep && weeks.canHoldStream(week.span)) return [];
    const text = new StreamWeekReport(studied.work(week)).text();
    if (text === undefined) {
      const missing = awaitsStep ? this.awaiting : this.idle;
      missing.warn(week.lastDay, { streamId: stream.uuid });
      return [];
    }
    const place = { uuid, streamId: stream.uuid, day: week.monday };
    const monday = known ? ok(known) : StudyDayAr.create(place, this.now());
    return monday.ok ? [{ monday: monday.value, week, text }] : [];
  }

  private async write(
    due: DueWeek,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    // Отметка «начато» — до вызова polis: потерянный ответ повторится
    const marked = due.monday.beginWeekReport(this.now());
    if (!marked.ok) return marked;
    const begin = this.createUow(job.trace);
    begin.register(due.monday, this.resolve.studyDays);
    const begun = await begin.commit();
    if (!begun.ok) return begun;
    return this.deliver(due, uow, job);
  }

  /** Повтор начатого: слова — заново по записям студентов, на конец недели. */
  private async repeat(
    monday: StudyDayAr,
    weeks: ReportWeeks,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const { streamId, day } = monday.view();
    const week = weeks.before(day);
    if (week === undefined || weeks.isExpired(week.lastDay)) {
      this.warn('так и не подтверждена polis — перестали повторять', monday);
      return this.settle(monday, 'skipped', uow);
    }
    const stream = await this.resolve.streams.findById(streamId);
    const studied = stream && (await this.count(stream));
    const text = studied && new StreamWeekReport(studied.work(week)).text();
    // Поток или его шаги пропали: слов взять неоткуда
    if (text === undefined) {
      this.warn('не повторить: не нашлись поток или его занятия', monday);
      return this.settle(monday, 'skipped', uow);
    }
    return this.deliver({ monday, week, text }, uow, job);
  }

  private async deliver(
    { monday, week, text }: DueWeek,
    uow: UnitOfWork,
    job: JobRun,
  ): Promise<Result<void, DomainError>> {
    const { streamId } = monday.view();
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const { firstDay: from, lastDay: to } = week;
    const reportId = StreamWeekReportId.of(streamId, to);
    const res = await this.call(
      RecordAppWeekUcDef,
      { reportId, polisId, from, to, text },
      this.caller,
      job.trace,
    );
    if (res.ok) return this.settle(monday, 'sent', uow);
    const refusal = new ReportRefusal(res.error);
    refusal.throwIfSilent();
    const settlement = refusal.settlement();
    if (settlement === undefined) return err(res.error);
    if (settlement === 'skipped') {
      this.warn(`polis не принял: ${res.error.code}`, monday);
    }
    return this.settle(monday, settlement, uow);
  }

  private async count(stream: StreamAr): Promise<StudyWeekDqs> {
    const students = await this.resolve.students.findByStream(stream.uuid);
    return new StudyWeekDqs(stream, students);
  }

  private settle(
    monday: StudyDayAr,
    settlement: ReportSettlement,
    uow: UnitOfWork,
  ): Result<void, never> {
    const settled = monday.settleWeekReport(settlement, this.now());
    if (settled.ok && settled.value === 'changed') {
      uow.register(monday, this.resolve.studyDays);
    }
    return ok();
  }

  private onceAWeek(message: string): DailyWarning {
    return new DailyWarning((data) =>
      this.resolve.app.logger.warn(this.ref.name, message, data),
    );
  }

  private warn(what: string, monday: StudyDayAr): void {
    const { streamId, day } = monday.view();
    this.resolve.app.logger.warn(
      this.ref.name,
      `запись о неделе группы: ${what}`,
      { streamId, monday: day },
    );
  }
}
