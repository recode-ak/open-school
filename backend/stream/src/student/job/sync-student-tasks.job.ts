import type { AppTask } from '@o-scl/domain/projects/contract';
import {
  STREAM_TASK_KINDS,
  type StreamModuleDef,
  StudentTasks,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import { StreamTaskSync } from '../../app-tasks/stream-task-sync';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';

/**
 * Сверка дел по записям студентов с polis (`StudentTasks`). Потоки всех записей
 * — одним чтением; запись без потока — пропуск.
 *
 * @see ./sync-student-tasks.job.test.ts
 */
export class SyncStudentTasksJob extends JobFromDef<
  typeof SyncStudentTasksJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStudentTasksJobDef, deps, module);
  }

  protected run(job: JobRun): Promise<JobReport> {
    const kinds = [
      STREAM_TASK_KINDS.enrollmentRequest,
      STREAM_TASK_KINDS.returnRequest,
      STREAM_TASK_KINDS.studyStalled,
      STREAM_TASK_KINDS.studentIdle,
      STREAM_TASK_KINDS.outcomeDue,
    ];
    const waiting = async () => ok({ tasks: await this.waiting(), unread: [] });
    const sync = new StreamTaskSync({ op: this, deps: this.resolve });
    return sync.run(job, [{ kinds, waiting }]);
  }

  private async waiting(): Promise<readonly AppTask[]> {
    const { students, streams, polis } = this.resolve;
    const records = [
      ...(await students.findRequested()),
      ...(await students.findReturnRequested()),
      ...(await students.findStudying()),
    ];
    const ids = new Set(records.map((it) => it.view().streamId));
    const found = await streams.findByIds([...ids]);
    const rules = new Map(
      found.map((stream) => {
        const { polisId } = new DerivedPolisIds(polis.id, stream.uuid);
        return [stream.uuid, new StudentTasks(stream, polisId)];
      }),
    );
    return records.flatMap(
      (it) => rules.get(it.view().streamId)?.waiting(it) ?? [],
    );
  }
}
