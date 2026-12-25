import type { OutcomeDueItem, OutcomeDueRefs } from './stream-tasks.types';

/**
 * Конверт задачи «Пора поставить итог» — одно правило для реакции на
 * `programFinished` и сверки: ключ — запись студента (итог ставится записи),
 * `refs` — запись, студент и поток, исполнитель — ментор потока.
 */
export class OutcomeDueTask {
  private constructor() {}

  static of(
    { studentId, userId, streamId }: OutcomeDueRefs,
    mentorId: string,
  ): OutcomeDueItem {
    return {
      key: studentId,
      refs: { studentId, userId, streamId },
      executorIds: [mentorId],
    };
  }
}
