import type { ModuleOutcome, StudentView } from '@o-scl/domain/stream/contract';
import type { OutcomeLeft, OutcomeStanding } from './student-outcome.types';

/** Признак исхода записи. */
type OutcomeSign = StudentView['outcome']['signs'][number];

/** Признак завершения модуля → итог, который он обозначает. */
const OUTCOME_OF_SIGN: Readonly<Partial<Record<OutcomeSign, ModuleOutcome>>> = {
  passed: 'advanced',
  not_mastered: 'not_advanced',
  unfinished: 'unfinished',
};

/** Признак ухода → как ушёл: покинул учёбу сам или перестал учиться. */
const LEFT_OF_SIGN: Readonly<Partial<Record<OutcomeSign, OutcomeLeft>>> = {
  left_voluntarily: 'self',
  stopped_studying: 'stopped',
};

/**
 * Положение записи студента для экрана «Итог»: категория исхода, признаки
 * исхода и признак «зачислен» — ответы агрегата (D-72), экран статус записи
 * сам не разбирает. Ушедший — как ушёл, по признаку ухода; прежняя запись без
 * признака — без уточнения.
 */
export class StudentOutcomeStanding {
  private constructor() {}

  static of(
    student: Pick<StudentView, 'outcome' | 'enrolled'>,
  ): OutcomeStanding {
    switch (student.outcome.category) {
      case 'abandoned': {
        const left = student.outcome.signs
          .map((sign) => LEFT_OF_SIGN[sign])
          .find((kind) => kind !== undefined);
        return left === undefined ? { state: 'left' } : { state: 'left', left };
      }
      case 'completed': {
        const current = student.outcome.signs
          .map((sign) => OUTCOME_OF_SIGN[sign])
          .find((outcome) => outcome !== undefined);
        return current === undefined
          ? { state: 'completed' }
          : { state: 'completed', current };
      }
      default:
        return { state: student.enrolled ? 'enrolled' : 'studying' };
    }
  }
}
