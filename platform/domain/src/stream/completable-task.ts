import type { CompletableItem, CompletableRefs } from './stream-tasks.types';

/**
 * Конверт задачи «поток можно завершить» — одно правило для реакций и сверки:
 * ключ — поток (задача одна на поток), `refs` — поток, исполнитель — ментор
 * потока.
 */
export class CompletableTask {
  private constructor() {}

  static of({ streamId }: CompletableRefs, mentorId: string): CompletableItem {
    return {
      key: streamId,
      refs: { streamId },
      executorIds: [mentorId],
    };
  }
}
