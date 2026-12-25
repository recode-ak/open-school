import type {
  ReturnRequestItem,
  ReturnRequestRefs,
} from './stream-tasks.types';

/**
 * Конверт задачи «просится обратно» — одно правило для реакции на
 * `returnRequested` и сверки: ключ — запись ушедшего (просьба живёт в ней;
 * повторная просьба после отказа — та же запись, задача откроется снова),
 * `refs` — запись, человек и поток, исполнитель — ментор потока.
 */
export class ReturnRequestTask {
  private constructor() {}

  static of(
    { studentId, userId, streamId }: ReturnRequestRefs,
    mentorId: string,
  ): ReturnRequestItem {
    return {
      key: studentId,
      refs: { studentId, userId, streamId },
      executorIds: [mentorId],
    };
  }
}
