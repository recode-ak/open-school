import {
  SchoolDay,
  STREAM_TASK_KINDS,
  StartDueTask,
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
 * конверт — `StartDueTask`, момент — «пора» (`StreamAr.startDueAt`). Решение,
 * что открыть и закрыть, — у модуля задач (`syncTasks`, тихо). Пустой список
 * тоже сверяется — так закрываются дела, которые больше не ждут.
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
}
