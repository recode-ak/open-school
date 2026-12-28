import type {
  StreamPolisIds,
  StudentAr,
  StudyPolisIds,
} from '@o-scl/domain/stream';
import { DeterministicId } from '../deterministic-id';

type Stay = ReturnType<StudentAr['stays']>[number];

/**
 * Id потока и целей учёбы в polis, выведенные из id школьных записей: хранить нечего, а
 * повтор шага не заводит второй полис или период. Основания менять нельзя — по
 * ним узнаётся уже записанное в polis (закреплены в `derived-polis-ids.test.ts`).
 */
export class DerivedPolisIds implements StreamPolisIds, StudyPolisIds {
  readonly polisId: string;
  readonly projectId: string;

  constructor(
    readonly parentId: string,
    streamId: string,
  ) {
    this.polisId = new DeterministicId(`stream-polis:${streamId}`).uuid();
    this.projectId = new DeterministicId(`stream-project:${streamId}`).uuid();
  }

  /**
   * У восстановленного периода (`unknown`) id — только из записи: он у неё
   * один, а его начало после отката версии бывает другим.
   */
  periodId(studentId: string, { from, came }: Stay): string {
    const start = came === 'unknown' ? '' : `:${from}`;
    return new DeterministicId(`stream-period:${studentId}${start}`).uuid();
  }

  studentGoalId(studentId: string, n: number): string {
    return new DeterministicId(`study-student:${studentId}:${n}`).uuid();
  }

  studyGoalId(studentId: string, projectId: string, n: number): string {
    const seed = `study-goal:${studentId}:${projectId}:${n}`;
    return new DeterministicId(seed).uuid();
  }
}
