import type { ContentSnapshot } from '@o-scl/domain/course/contract';
import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { StudentAr } from './student/student.ar';
import type { StepRecord } from './student/student.state';
import type { StudentPlace } from './student-place.types';

/**
 * DQS: место студента в программе потока на момент — для сводок, где о
 * человеке говорят «проект 2/6, урок 4/8». Место — урок открытого шага: закончил
 * урок и получил следующий — уже в следующем. Открытого нет — урок последнего
 * пройденного. Только читает.
 *
 * @see ./student-place.dqs.test.ts
 */
export class StudentPlaceDqs {
  constructor(
    private readonly program: ContentSnapshot,
    private readonly student: ReadonlyAr<StudentAr>,
  ) {}

  /** Место на момент `at`; шагов программы у студента ещё нет — `undefined`. */
  at(at: Timestamp): StudentPlace | undefined {
    const steps = this.student.view().steps;
    const isDone = ({ completedAt }: StepRecord) =>
      completedAt !== undefined && completedAt < at;
    const open = this.lessonOf(
      steps.findLast((it) => it.issuedAt < at && !isDone(it)),
    );
    if (open !== undefined) return open;
    const done = steps
      .filter(isDone)
      .sort((a, b) => (a.completedAt ?? 0) - (b.completedAt ?? 0));
    return this.isProgramDone(done)
      ? { status: 'programDone' }
      : this.lessonOf(done.at(-1));
  }

  private isProgramDone(done: readonly StepRecord[]): boolean {
    const ids = new Set(done.map((it) => it.stepId));
    const program = this.program.flatMap((project) =>
      project.lessons.flatMap((lesson) => lesson.stepIds),
    );
    return program.length > 0 && program.every((id) => ids.has(id));
  }

  /** Урок шага; шага нет или он вне программы — `undefined`. */
  private lessonOf(step: StepRecord | undefined): StudentPlace | undefined {
    if (step === undefined) return undefined;
    for (const [index, { lessons }] of this.program.entries()) {
      const at = lessons.findIndex((it) => it.stepIds.includes(step.stepId));
      const lesson = lessons[at];
      if (lesson === undefined) continue;
      return {
        status: 'lesson',
        project: index + 1,
        projects: this.program.length,
        lesson: at + 1,
        lessons: lessons.length,
        lessonTitle: lesson.lessonTitle,
      };
    }
    return undefined;
  }
}
