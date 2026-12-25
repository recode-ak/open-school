import {
  NoticeStreamStartsJobDef,
  SchoolDay,
  STREAM_TASK_KINDS,
  StartDueTask,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

/**
 * День старта: потоки в наборе, которым пора (`StreamAr.isStartDue`), — по
 * одному `openTasks` громко (без `quiet`), конверт — `StartDueTask`. Отказ у
 * одного потока не останавливает другие (`forEach`). Повторов нет: открытую
 * задачу `openTasks` только обновляет.
 *
 * @see ./notice-stream-starts.job.test.ts
 */
export class NoticeStreamStartsJob extends JobFromDef<
  typeof NoticeStreamStartsJobDef,
  StreamDeps
> {
  private readonly day: SchoolDay;

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(NoticeStreamStartsJobDef, deps, module);
    this.day = new SchoolDay(deps.schoolZone);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = this.now();
    const enrolling = await this.resolve.streams.findAll({
      status: 'enrollment',
    });
    const due = enrolling.filter((stream) => stream.isStartDue(this.day, at));
    return job.forEach(due, async (stream) => {
      const res = await this.call(
        OpenTasksUcDef,
        {
          kind: STREAM_TASK_KINDS.startDue,
          ...StartDueTask.of({ streamId: stream.uuid }, stream.mentorId()),
        },
        this.caller,
        job.trace,
      );
      return res.ok ? ok() : res;
    });
  }
}
