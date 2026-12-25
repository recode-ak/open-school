import type { ReadonlyAr } from 'dmg-core';
import type { CourseOutcomes } from './course-outcomes.types';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import type { OutcomeSign } from './student/student.types';

/**
 * DQS: чем кончилась учёба по курсу (DOM-07). Считает участия — записи в
 * законченных потоках модулей курса («поток курса» — как в `CourseUsageDqs`);
 * заявка и отказ в ней — не участие. Только читает.
 * @see platform/domain/docs/stream.md §10
 */
export class CourseOutcomesDqs {
  private readonly finished: readonly string[];

  constructor(
    moduleIds: readonly string[],
    streams: readonly ReadonlyAr<StreamAr>[],
  ) {
    this.finished = streams
      .filter(
        (stream) =>
          moduleIds.includes(stream.moduleId()) && !stream.isInProgress(),
      )
      .map((stream) => stream.uuid);
  }

  /** Законченные потоки курса: их записи и нужны `outcomes`. */
  streamIds(): readonly string[] {
    return this.finished;
  }

  /** Записи других потоков не считаются. */
  outcomes(students: readonly ReadonlyAr<StudentAr>[]): CourseOutcomes {
    const records = students.filter(
      (student) =>
        this.finished.some((id) => student.belongsToStream(id)) &&
        !['requested', 'declined'].includes(student.outcomeCategory()),
    );
    const left = records.filter(
      (student) => student.outcomeCategory() === 'abandoned',
    );
    const signed = (sign: OutcomeSign) =>
      records.filter((student) => student.outcomeSigns().includes(sign)).length;
    const voluntary = signed('left_voluntarily');
    const stopped = signed('stopped_studying');
    return {
      started: records.length,
      passed: signed('passed'),
      notMastered: signed('not_mastered'),
      unfinished: signed('unfinished'),
      noOutcome: records.filter(
        (student) => student.outcomeCategory() === 'in_progress',
      ).length,
      left: {
        total: left.length,
        voluntary,
        stopped,
        unknown: left.length - voluntary - stopped,
      },
    };
  }
}
