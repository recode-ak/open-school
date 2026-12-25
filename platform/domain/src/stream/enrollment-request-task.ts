import type {
  EnrollmentRequestItem,
  EnrollmentRequestRefs,
} from './stream-tasks.types';

/**
 * Конверт задачи «заявка в идущий поток» — одно правило для реакции на
 * `requested` и сверки: ключ — запись-заявка (повторная заявка после отказа —
 * новая запись, значит новая задача), `refs` — заявка, подавший и поток,
 * исполнитель — ментор потока.
 */
export class EnrollmentRequestTask {
  private constructor() {}

  static of(
    { studentId, userId, streamId }: EnrollmentRequestRefs,
    mentorId: string,
  ): EnrollmentRequestItem {
    return {
      key: studentId,
      refs: { studentId, userId, streamId },
      executorIds: [mentorId],
    };
  }
}
