import type { AppTask } from '@o-scl/domain/projects/contract';
import {
  SchoolDay,
  STREAM_TASK_KINDS,
  type StreamModuleDef,
  StreamTasks,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import { CompletableTasks } from '../../app-tasks/completable-tasks';
import { StreamTaskSync } from '../../app-tasks/stream-task-sync';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';

/**
 * Сверка дел по потокам с polis (`StreamTasks`). «Завершить поток» зависит от
 * задач полиса: не прочитали их — дело этого потока остаётся как есть.
 *
 * @see ./sync-stream-tasks.job.test.ts
 */
export class SyncStreamTasksJob extends JobFromDef<
  typeof SyncStreamTasksJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStreamTasksJobDef, deps, module);
  }

  protected run(job: JobRun): Promise<JobReport> {
    const { startDue, completable } = STREAM_TASK_KINDS;
    const { resolve: deps } = this;
    const { trace } = job;
    return new StreamTaskSync({ op: this, deps }).run(job, [
      {
        kinds: [startDue],
        waiting: async () => ok({ tasks: await this.startDue(), unread: [] }),
      },
      {
        kinds: [completable],
        keepSince: true,
        waiting: async () =>
          new CompletableTasks({ op: this, deps, trace }).of(
            await deps.streams.findAll({ status: 'active' }),
          ),
      },
    ]);
  }

  private async startDue(): Promise<readonly AppTask[]> {
    const { streams, polis, schoolZone } = this.resolve;
    const day = new SchoolDay(schoolZone);
    const at = this.now();
    const enrolling = await streams.findAll({ status: 'enrollment' });
    return enrolling.flatMap((stream) => {
      const { polisId } = new DerivedPolisIds(polis.id, stream.uuid);
      return new StreamTasks(stream, { polisId, day }).startDue(at);
    });
  }
}
