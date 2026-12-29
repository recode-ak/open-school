import {
  SchoolDay,
  SendDaySummariesJobDef,
  type StreamAr,
  type StreamModuleDef,
  StudyDayAr,
  StudyDayDqs,
  StudyEvening,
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

/** Поток, о дне которого ещё не говорили; `studyDay` — если день уже заведён. */
type Due = {
  readonly evening: StudyEvening;
  readonly stream: StreamAr;
  readonly studyDay: StudyDayAr | undefined;
};

/**
 * Вечерние сводки: вечер (`StudyEvening`) → идущие потоки без сводки → на поток
 * своя UoW: счёт `StudyDayDqs`, отметка дня и события одной записью. Потоки
 * независимы: упавший или не отданный polis ждёт следующего прогона. Отрезки у
 * него те же — зависят только от дня, и шаги те же; минуты открытого занятия
 * считаются до `lastActionAt`, поэтому могут вырасти. Сегодняшний конец урока
 * ещё ждёт polis — поток тоже ждёт: иначе сводка сказала бы о дне без него.
 */
export class SendDaySummariesJob extends JobFromDef<
  typeof SendDaySummariesJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SendDaySummariesJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = this.now();
    const evening = StudyEvening.at(at, new SchoolDay(this.resolve.schoolZone));
    // До чтения потоков: днём прогон не должен дёргать polis каждые 10 минут
    const due = evening === undefined ? [] : await this.due(evening);
    return job.forEach(due, (it, uow) => this.send(it, at, uow));
  }

  /** Отбор до `forEach`: вечер, где всё уже ушло, — пустой прогон. */
  private async due(evening: StudyEvening): Promise<readonly Due[]> {
    const running = await this.resolve.streams.findAll({ status: 'active' });
    const due: Due[] = [];
    for (const stream of running) {
      const studyDay = await this.studyDay(stream, evening.day);
      if (!studyDay?.isSummarySent()) due.push({ evening, stream, studyDay });
    }
    return due;
  }

  private async send(
    { evening, stream, studyDay }: Due,
    at: Timestamp,
    uow: UnitOfWork,
  ): Promise<Result<void, DomainError>> {
    const students = await this.resolve.students.findByStream(stream.uuid);
    const studied = new StudyDayDqs(stream, students);
    // Не дошёл и до полуночи — сводки за этот день не будет, как и без polis
    if (studied.awaitsStep(evening.today)) return ok();
    const yesterday = await this.studyDay(stream, evening.yesterday);
    const summary = studied.summary(
      evening,
      yesterday?.isSummarySent() ?? false,
    );
    const day =
      studyDay === undefined
        ? this.newDay(stream, evening.day, at)
        : ok(studyDay);
    if (!day.ok) return day;
    const sent = day.value.sendSummary(summary, at);
    if (!sent.ok) return sent;
    uow.register(day.value, this.resolve.studyDays);
    return ok();
  }

  private newDay(stream: StreamAr, day: string, at: Timestamp) {
    const uuid = StudyDayId.of(stream.uuid, day);
    return StudyDayAr.create({ uuid, streamId: stream.uuid, day }, at);
  }

  private studyDay(stream: StreamAr, day: string) {
    return this.resolve.studyDays.findById(StudyDayId.of(stream.uuid, day));
  }
}
