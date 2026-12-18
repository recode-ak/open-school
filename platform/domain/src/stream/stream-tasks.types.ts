import type * as v from 'valibot';
import type { StreamTaskRefs } from './stream-tasks.const';

/** `refs` дела «заявка в идущий поток»: запись-заявка, подавший и поток. */
export type EnrollmentRequestRefs = v.InferOutput<
  typeof StreamTaskRefs.enrollmentRequest
>;

/** Конверт дела «заявка в идущий поток»: ключ, `refs` и исполнители — вход `openTasks` и дело `syncTasks`. */
export type EnrollmentRequestItem = {
  readonly key: string;
  readonly refs: EnrollmentRequestRefs;
  readonly executorIds: string[];
};

/** `refs` дела «просится обратно»: запись ушедшего, человек и поток. */
export type ReturnRequestRefs = v.InferOutput<
  typeof StreamTaskRefs.returnRequest
>;

/** Конверт дела «просится обратно»: ключ — запись ушедшего, `refs` и исполнитель-ментор. */
export type ReturnRequestItem = {
  readonly key: string;
  readonly refs: ReturnRequestRefs;
  readonly executorIds: string[];
};

/** `refs` дел простоя «Учёба стоит» и «не занимается»: запись, студент и поток. */
export type StudentIdleRefs = v.InferOutput<typeof StreamTaskRefs.studentIdle>;

/** Конверт дела простоя: ключ — запись студента, `refs` и исполнитель. */
export type StudentIdleItem = {
  readonly key: string;
  readonly refs: StudentIdleRefs;
  readonly executorIds: string[];
};

/** `refs` дела «Пора поставить итог»: запись студента, студент и поток. */
export type OutcomeDueRefs = v.InferOutput<typeof StreamTaskRefs.outcomeDue>;

/** Конверт дела «Пора поставить итог»: ключ — запись студента, `refs` и исполнитель-ментор. */
export type OutcomeDueItem = {
  readonly key: string;
  readonly refs: OutcomeDueRefs;
  readonly executorIds: string[];
};

/** `refs` дела «пора запустить поток»: поток. */
export type StartDueRefs = v.InferOutput<typeof StreamTaskRefs.startDue>;

/** Конверт дела «пора запустить поток»: ключ — поток, `refs` и исполнитель-ментор. */
export type StartDueItem = {
  readonly key: string;
  readonly refs: StartDueRefs;
  readonly executorIds: string[];
};

/** `refs` дела «поток можно завершить»: поток. */
export type CompletableRefs = v.InferOutput<typeof StreamTaskRefs.completable>;

/** Конверт дела «поток можно завершить»: ключ — поток, `refs` и исполнитель-ментор. */
export type CompletableItem = {
  readonly key: string;
  readonly refs: CompletableRefs;
  readonly executorIds: string[];
};
