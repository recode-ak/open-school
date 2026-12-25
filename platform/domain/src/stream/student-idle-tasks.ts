import type { StudentIdleItem, StudentIdleRefs } from './stream-tasks.types';

/**
 * Конверты задач простоя — одно правило для реакций на события обхода и для
 * сверки: ключ — запись студента (новый простой — та же запись, задача
 * открывается заново после закрытого), `refs` — запись, студент и поток.
 * «Учёба стоит» исполняет сам студент, «не занимается» — ментор потока.
 */
export class StudentIdleTasks {
  private constructor() {}

  /** Задача «Учёба стоит» студенту. */
  static stalled(refs: StudentIdleRefs): StudentIdleItem {
    return StudentIdleTasks.item(refs, refs.userId);
  }

  /** Задача «не занимается» ментору потока `mentorId`. */
  static idle(refs: StudentIdleRefs, mentorId: string): StudentIdleItem {
    return StudentIdleTasks.item(refs, mentorId);
  }

  private static item(
    { studentId, userId, streamId }: StudentIdleRefs,
    executorId: string,
  ): StudentIdleItem {
    return {
      key: studentId,
      refs: { studentId, userId, streamId },
      executorIds: [executorId],
    };
  }
}
