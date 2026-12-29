import {
  SchoolDay,
  SendWeekSummariesJobDef,
  type StreamAr,
  type StreamModuleDef,
  StudyDayAr,
  StudyWeek,
  StudyWeekDqs,
} from '@o-scl/domain/stream';
import { type DomainError, ok, type Result, type Timestamp } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';
import { StudyDayId } from '../study-day-id';

/** Поток, о неделе которого ещё не говорили; `monday` — если день уже заведён. */
type Due = {
  readonly week: StudyWeek;
  readonly stream: StreamAr;
  readonly monday: StudyDayAr | undefined;
};

/**
 * Недельные сводки — как вечерние (`SendDaySummariesJob`): неделя (`StudyWeek`)
 * → идущие потоки без отметки → на поток своя UoW: счёт `StudyWeekDqs`, отметка
 * в записи понедельника и события одной записью. Потоки независимы: упавший или
 * не отданный polis ждёт следующего прогона, счёт у него тот же. Конец урока той
 * недели ещё ждёт polis — поток тоже ждёт.
 */
export class SendWeekSummariesJob extends JobFromDef<
  typeof SendWeekSummariesJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SendWeekSummariesJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = this.now();
    const week = StudyWeek.at(at, new SchoolDay(this.resolve.schoolZone));
    // До чтения потоков: вне понедельника прогон не должен дёргать polis
    const due = week === undefined ? [] : await this.due(week);
    return job.forEach(due, (it, uow) => this.send(it, at, uow));
  }

  /** Отбор до `forEach`: утро, где всё уже ушло, — пустой прогон. */
  private async due(week: StudyWeek): Promise<readonly Due[]> {
    const running = await this.resolve.streams.findAll({ status: 'active' });
    const due: Due[] = [];
    for (const stream of running) {
      const uuid = StudyDayId.of(stream.uuid, week.monday);
      const monday = await this.resolve.studyDays.findById(uuid);
      if (!monday?.isWeekSummarySent()) due.push({ week, stream, monday });
    }
    return due;
  }

  private async send(
    { week, stream, monday }: Due,
    at: Timestamp,
    uow: UnitOfWork,
  ): Promise<Result<void, DomainError>> {
    const students = await this.resolve.students.findByStream(stream.uuid);
    const studied = new StudyWeekDqs(stream, students);
    // Не дошёл и до 21:00 — сводки за эту неделю не будет, как и без polis
    if (studied.awaitsStep(week)) return ok();
    const day =
      monday === undefined ? this.newDay(stream, week.monday, at) : ok(monday);
    if (!day.ok) return day;
    const sent = day.value.sendWeekSummary(week, studied.summary(week, at), at);
    if (!sent.ok) return sent;
    uow.register(day.value, this.resolve.studyDays);
    return ok();
  }

  private newDay(stream: StreamAr, day: string, at: Timestamp) {
    const uuid = StudyDayId.of(stream.uuid, day);
    return StudyDayAr.create({ uuid, streamId: stream.uuid, day }, at);
  }
}
