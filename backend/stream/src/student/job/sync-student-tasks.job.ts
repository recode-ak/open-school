import {
  EnrollmentRequestTask,
  type IdleState,
  type InactivityFacts,
  OutcomeDueTask,
  ReturnRequestTask,
  STREAM_TASK_KINDS,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
  StudentIdleFacts,
  type StudentIdleRefs,
  StudentIdleTasks,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream';
import { SyncTasksUcDef } from '@o-scl/domain/task/contract';
import { type InputOf, ok } from 'dmg-core';
import { JobFromDef, type JobReport, type JobRun } from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

/** Вход `syncTasks` одного вида: что сейчас ждёт решения в записях студентов. */
type Sync = InputOf<typeof SyncTasksUcDef>;

/**
 * Учащийся с потоком для сверки: `refs` дела, ментор потока, запись, факты
 * обхода (в том числе «ждёт итога») и правило простоя записи.
 */
type StudyCase = {
  readonly refs: StudentIdleRefs;
  readonly mentorId: string;
  readonly student: StudentAr;
  readonly facts: InactivityFacts;
  readonly state: IdleState;
};

/**
 * Сверка «Моих задач» по записям студентов, по виду на шаг `forEach` (отказ
 * одного не останавливает другие):
 * - заявки в идущий поток — `findRequested`, ментор — поток заявки, конверт —
 *   `EnrollmentRequestTask`, момент — подача (`enrolledAt`);
 * - просьбы ушедших вернуться — `findReturnRequested`, ментор — поток записи,
 *   конверт — `ReturnRequestTask`, момент — подача просьбы;
 * - дела простоя — `findStudying` (D-87), ждёт ли дело — `StudentAr`
 *   (`stalledCase`, `idleCase`) с фактами обхода (`StudentIdleFacts`),
 *   конверты — `StudentIdleTasks`, момент — отметка обхода;
 * - дело «Пора поставить итог» — те же учащиеся, ждёт ли — факт обхода
 *   `awaitsOutcome` (`StudentProgressDqs`), конверт — `OutcomeDueTask`,
 *   момент — поздняя отметка шага (`StudentAr.programDoneAt`).
 * Потоки всех записей — одним чтением; запись без потока — пропуск. Решение,
 * что открыть и закрыть, — у модуля задач (`syncTasks`, тихо). Пустой список
 * тоже сверяется — так закрываются дела, которые больше не ждут.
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
    const { students } = this.resolve;
    const requests = await students.findRequested();
    const returns = await students.findReturnRequested();
    const studying = await students.findStudying();
    const streams = await this.resolve.streams.findByIds([
      ...new Set(
        [...requests, ...returns, ...studying].map((r) => r.view().streamId),
      ),
    ]);
    const byId = new Map(streams.map((stream) => [stream.uuid, stream]));
    const cases = this.studyCases(studying, byId);
    const syncs: readonly Sync[] = [
      {
        kind: STREAM_TASK_KINDS.enrollmentRequest,
        items: this.requestItems(requests, byId),
      },
      {
        kind: STREAM_TASK_KINDS.returnRequest,
        items: this.returnItems(returns, byId),
      },
      {
        kind: STREAM_TASK_KINDS.studyStalled,
        items: cases.flatMap(({ refs, state }) =>
          state.stalled && state.studentNoticedAt !== undefined
            ? [
                {
                  ...StudentIdleTasks.stalled(refs),
                  since: state.studentNoticedAt,
                },
              ]
            : [],
        ),
      },
      {
        kind: STREAM_TASK_KINDS.studentIdle,
        items: cases.flatMap(({ refs, state, mentorId }) =>
          state.idle && state.mentorNoticedAt !== undefined
            ? [
                {
                  ...StudentIdleTasks.idle(refs, mentorId),
                  since: state.mentorNoticedAt,
                },
              ]
            : [],
        ),
      },
      {
        kind: STREAM_TASK_KINDS.outcomeDue,
        items: cases.flatMap(({ refs, mentorId, student, facts }) => {
          if (!facts.awaitsOutcome) return [];
          const since = student.programDoneAt();
          const item = OutcomeDueTask.of(refs, mentorId);
          return [since === undefined ? item : { ...item, since }];
        }),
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
    streams: ReadonlyMap<string, StreamAr>,
  ): Sync['items'] {
    return requests.flatMap((request) => {
      const { uuid, userId, streamId, enrolledAt } = request.view();
      const mentorId = streams.get(streamId)?.mentorId();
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

  /**
   * Дела ждущих просьб вернуться: ментор — из потока записи, момент — подача
   * просьбы; потока нет — пропуск.
   */
  private returnItems(
    returns: readonly StudentAr[],
    streams: ReadonlyMap<string, StreamAr>,
  ): Sync['items'] {
    return returns.flatMap((student) => {
      const { uuid, userId, streamId, returnRequest } = student.view();
      const mentorId = streams.get(streamId)?.mentorId();
      const since = returnRequest?.pendingAt;
      if (mentorId === undefined || since === undefined) return [];
      return [
        {
          ...ReturnRequestTask.of(
            { studentId: uuid, userId, streamId },
            mentorId,
          ),
          since,
        },
      ];
    });
  }

  /**
   * Учащиеся с потоком: факты обхода и простой по правилу записи
   * (`idleState`); запись без потока — пропуск.
   */
  private studyCases(
    studying: readonly StudentAr[],
    streams: ReadonlyMap<string, StreamAr>,
  ): StudyCase[] {
    const at = this.now();
    return studying.flatMap((student) => {
      const { uuid, userId, streamId } = student.view();
      const stream = streams.get(streamId);
      if (stream === undefined) return [];
      const facts = StudentIdleFacts.of(stream, student);
      return [
        {
          refs: { studentId: uuid, userId, streamId },
          mentorId: stream.mentorId(),
          student,
          facts,
          state: student.idleState(at, facts),
        },
      ];
    });
  }
}
