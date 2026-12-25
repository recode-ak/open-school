import type * as v from 'valibot';
import type { StreamTaskRefs } from './stream-tasks.const';

/** `refs` задачи «заявка в идущий поток»: запись-заявка, подавший и поток. */
export type EnrollmentRequestRefs = v.InferOutput<
  typeof StreamTaskRefs.enrollmentRequest
>;

/** Конверт задачи «заявка в идущий поток»: ключ, `refs` и исполнители — вход `openTasks` и задача `syncTasks`. */
export type EnrollmentRequestItem = {
  readonly key: string;
  readonly refs: EnrollmentRequestRefs;
  readonly executorIds: string[];
};

/** `refs` задачи «просится обратно»: запись ушедшего, человек и поток. */
export type ReturnRequestRefs = v.InferOutput<
  typeof StreamTaskRefs.returnRequest
>;

/** Конверт задачи «просится обратно»: ключ — запись ушедшего, `refs` и исполнитель-ментор. */
export type ReturnRequestItem = {
  readonly key: string;
  readonly refs: ReturnRequestRefs;
  readonly executorIds: string[];
};

/** `refs` задач простоя «Учёба стоит» и «не занимается»: запись, студент и поток. */
export type StudentIdleRefs = v.InferOutput<typeof StreamTaskRefs.studentIdle>;

/** Конверт задачи простоя: ключ — запись студента, `refs` и исполнитель. */
export type StudentIdleItem = {
  readonly key: string;
  readonly refs: StudentIdleRefs;
  readonly executorIds: string[];
};

/** `refs` задачи «Пора поставить итог»: запись студента, студент и поток. */
export type OutcomeDueRefs = v.InferOutput<typeof StreamTaskRefs.outcomeDue>;

/** Конверт задачи «Пора поставить итог»: ключ — запись студента, `refs` и исполнитель-ментор. */
export type OutcomeDueItem = {
  readonly key: string;
  readonly refs: OutcomeDueRefs;
  readonly executorIds: string[];
};

/** `refs` задачи «пора запустить поток»: поток. */
export type StartDueRefs = v.InferOutput<typeof StreamTaskRefs.startDue>;

/** Конверт задачи «пора запустить поток»: ключ — поток, `refs` и исполнитель-ментор. */
export type StartDueItem = {
  readonly key: string;
  readonly refs: StartDueRefs;
  readonly executorIds: string[];
};

/** `refs` задачи «поток можно завершить»: поток. */
export type CompletableRefs = v.InferOutput<typeof StreamTaskRefs.completable>;

/** Конверт задачи «поток можно завершить»: ключ — поток, `refs` и исполнитель-ментор. */
export type CompletableItem = {
  readonly key: string;
  readonly refs: CompletableRefs;
  readonly executorIds: string[];
};
