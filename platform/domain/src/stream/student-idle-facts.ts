import type { ReadonlyAr } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import type { InactivityFacts } from './student/student.types';
import { StudentProgressDqs } from './student-progress.dqs';
import { DEFAULT_IDLE_TERM_DAYS } from './study-term';

/**
 * Факты правила простоя по потоку записи — одни для обхода, сверки,
 * «Напомнить позже» и чтения простоя: поток идёт (`StreamAr.isRunning`), запись не
 * ждёт итога по снимку потока, срок без занятий потока, учится ли запись с запуска. Поток не найден —
 * простой не идёт (срок — умолчание, его не читают).
 */
export class StudentIdleFacts {
  private constructor() {}

  static of(
    stream: ReadonlyAr<StreamAr> | undefined,
    student: ReadonlyAr<StudentAr>,
  ): InactivityFacts {
    if (stream === undefined) {
      return {
        streamRunning: false,
        awaitsOutcome: false,
        idleTermDays: DEFAULT_IDLE_TERM_DAYS,
      };
    }
    return {
      streamRunning: stream.isRunning(),
      ...(stream.isLaunchedAt(student.view().activeSince)
        ? { fromLaunch: true }
        : {}),
      idleTermDays: stream.idleTermDays(),
      awaitsOutcome: new StudentProgressDqs(
        stream.view().contentSnapshot,
        student,
      ).awaitsOutcome(),
    };
  }
}
