import {
  EnrollmentRequestTask,
  STREAM_TASK_KINDS,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream';
import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { type InputOf, ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

/** Вход `syncTasks` одного вида: что сейчас ждёт решения в записях студентов. */
type Sync = InputOf<typeof SyncTasksUcDef>;

/**
 * Сверка «Моих задач» по записям студентов: ждущие заявки в идущий поток —
 * репозиторий, ментор — их поток (одним чтением); конверт дела —
 * `EnrollmentRequestTask`, как у реакции на `requested`; момент — подача
 * заявки (`enrolledAt`). Заявка без потока — пропуск. Решение, что открыть и
 * закрыть, — у модуля задач (`syncTasks`, тихо). Вид — шаг `forEach`: отказ
 * одного не останавливает другие (Ф4, Ф6 добавят свои виды записи).
 * Пустой список тоже сверяется — так закрываются дела, которые больше не ждут.
 *
 * @see student/job/sync-student-tasks.job.test.ts
 */
export class SyncStudentTasksJob extends JobFromDef<
  typeof SyncStudentTasksJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SyncStudentTasksJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const requests = await this.resolve.students.findRequested();
    const streams = await this.resolve.streams.findByIds([
      ...new Set(requests.map((r) => r.view().streamId)),
    ]);
    const syncs: readonly Sync[] = [
      {
        kind: STREAM_TASK_KINDS.enrollmentRequest,
        items: this.requestItems(requests, streams),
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

  /** Дела ждущих заявок: ментор — из потока заявки; потока нет — пропуск. */
  private requestItems(
    requests: readonly StudentAr[],
    streams: readonly StreamAr[],
  ): Sync['items'] {
    const mentors = new Map(streams.map((s) => [s.uuid, s.mentorId()]));
    return requests.flatMap((request) => {
      const { uuid, userId, streamId, enrolledAt } = request.view();
      const mentorId = mentors.get(streamId);
      if (mentorId === undefined) return [];
      return [
        {
          ...EnrollmentRequestTask.of(
            { studentId: uuid, userId, streamId },
            mentorId,
          ),
          since: enrolledAt,
        },
      ];
    });
  }
}
