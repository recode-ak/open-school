import type { StartDueItem, StartDueRefs } from './stream-tasks.types';

/**
 * Конверт задачи «пора запустить поток» — одно правило для задания дня
 * старта, сверки и реакции на перенос старта: ключ — поток (задача одна на
 * поток), `refs` — поток, исполнитель — ментор потока.
 */
export class StartDueTask {
  private constructor() {}

  static of({ streamId }: StartDueRefs, mentorId: string): StartDueItem {
    return {
      key: streamId,
      refs: { streamId },
      executorIds: [mentorId],
    };
  }
}
