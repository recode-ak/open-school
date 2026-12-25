import {
  CompletableTask,
  SchoolDay,
  STREAM_TASK_KINDS,
  StartDueTask,
  type StreamAr,
  StreamMembersDqs,
  type StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream';
import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { type InputOf, ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

/** Вход `syncTasks` одного вида: что сейчас ждёт в потоках. */
type Sync = InputOf<typeof SyncTasksUcDef>;

/**
 * Сверка «Моих задач» по потокам, по виду на шаг `forEach`: «пора
 * запустить» — потоки в наборе, которым пора (`StreamAr.isStartDue`),
 * конверт — `StartDueTask`, момент — «пора» (`StreamAr.startDueAt`); «можно
 * завершить» — идущие потоки, которые можно завершить
 * (`StreamMembersDqs.completable`; записи — одним `findByStreams`), конверт —
 * `CompletableTask`, без момента: когда ушёл последний мешавший, в записях
 * не хранится (у ухода и отклонения заявки нет времени). Решение,
 * что открыть и закрыть, — у модуля задач (`syncTasks`, тихо). Пустой список
 * тоже сверяется — так закрываются задачи, которые больше не ждут.
 *
 * @see ./sync-stream-tasks.job.test.ts
 */
export class SyncStreamTasksJob extends JobFromDef<
  typeof SyncStreamTasksJobDef,
  StreamDeps
> {
  private readonly day: SchoolDay;

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStreamTasksJobDef, deps, module);
    this.day = new SchoolDay(deps.schoolZone);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = this.now();
    const enrolling = await this.resolve.streams.findAll({
      status: 'enrollment',
    });
    const completable = await this.completable();
    const syncs: readonly Sync[] = [
      {
        kind: STREAM_TASK_KINDS.startDue,
        items: enrolling
          .filter((stream) => stream.isStartDue(this.day, at))
          .map((stream) => ({
            ...StartDueTask.of({ streamId: stream.uuid }, stream.mentorId()),
            since: stream.startDueAt(this.day),
          })),
      },
      {
        kind: STREAM_TASK_KINDS.completable,
        items: completable.map((stream) =>
          CompletableTask.of({ streamId: stream.uuid }, stream.mentorId()),
        ),
      },
    ];
    return job.forEach(syncs, async (sync) => {
      const res = await this.call(SyncTasksUcDef, sync, this.caller, job.trace);
      if (!res.ok) return res;
      const { opened, closed } = res.value;
      if (opened + closed > 0) {
        this.resolve.app.logger.info(
          this.def.name,
          `Сверка задач: открыто ${opened}, закрыто ${closed}`,
          { kind: sync.kind },
        );
      }
      return ok();
    });
  }

  /** Идущие потоки, которые можно завершить; записи всех — одним чтением. */
  private async completable(): Promise<readonly StreamAr[]> {
    const running = await this.resolve.streams.findAll({ status: 'active' });
    if (running.length === 0) return [];
    const students = await this.resolve.students.findByStreams(
      running.map((stream) => stream.uuid),
    );
    return running.filter((stream) =>
      new StreamMembersDqs(
        stream,
        students.filter((student) => student.belongsToStream(stream.uuid)),
      ).completable(),
    );
  }
}
