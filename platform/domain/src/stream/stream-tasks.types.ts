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
