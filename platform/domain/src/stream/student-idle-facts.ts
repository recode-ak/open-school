import type { ReadonlyAr } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import type { InactivityFacts } from './student/student.types';
import { StudentProgressDqs } from './student-progress.dqs';

/**
 * Факты правила простоя по потоку записи — одни для обхода, сверки,
 * «Оставить» и чтения простоя: поток идёт (`StreamAr.isRunning`) и запись не
 * ждёт итога по снимку потока. Поток не найден — простой не идёт.
 */
export class StudentIdleFacts {
  private constructor() {}

  static of(
    stream: ReadonlyAr<StreamAr> | undefined,
    student: ReadonlyAr<StudentAr>,
  ): InactivityFacts {
    if (stream === undefined) {
      return { streamRunning: false, awaitsOutcome: false };
    }
    return {
      streamRunning: stream.isRunning(),
      awaitsOutcome: new StudentProgressDqs(
        stream.view().contentSnapshot,
        student,
      ).awaitsOutcome(),
    };
  }
}
