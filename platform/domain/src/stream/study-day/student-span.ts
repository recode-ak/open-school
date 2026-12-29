import type { ReadonlyAr } from 'dmg-core';
import type { StudentAr } from '../student/student.ar';
import type { StepRecord } from '../student/student.state';
import type { LessonsPassed } from '../student-report/student-report.types';
import type { DaySpan, ProgramUnit, TouchedUnits } from './study-day.types';

/**
 * Свои шаги студента на отрезке и что они сделали с уроками и проектами.
 * Зачтённые обновлением шаги работой не считаются, но пройденными — да.
 *
 * @see ../study-day.dqs.test.ts
 */
export class StudentSpan {
  /** Свои шаги, законченные на отрезке, по порядку завершения. */
  readonly steps: readonly StepRecord[];

  constructor(
    private readonly student: ReadonlyAr<StudentAr>,
    private readonly span: DaySpan,
  ) {
    this.steps = student
      .view()
      .steps.filter(
        ({ status, completedAt, completionSource }) =>
          status === 'completed' &&
          completionSource === undefined &&
          this.has(completedAt),
      )
      .sort((a, b) => (a.completedAt ?? 0) - (b.completedAt ?? 0));
  }

  /**
   * Ждёт ли polis конец урока, сделанный на отрезке: в шагах его ещё нет, и
   * счёт отрезка неполон.
   */
  awaitsStep(): boolean {
    const begun = this.student.begun();
    return begun?.action === 'completeStep' && this.has(begun.at);
  }

  /** Уроки или проекты, где сделаны эти шаги: закончены, начаты, идут. */
  touched(units: readonly ProgramUnit[]): TouchedUnits {
    const worked = new Set(this.steps.map((step) => step.stepId));
    const before = this.doneBefore(this.span.from);
    const after = this.doneBefore(this.span.to);
    const touched = units.filter((it) =>
      it.stepIds.some((id) => worked.has(id)),
    );
    const open = touched.filter(
      (it) => !it.stepIds.every((id) => after.has(id)),
    );
    const isStarted = (it: ProgramUnit) =>
      !it.stepIds.some((id) => before.has(id));
    return {
      finished: touched.filter((it) => !open.includes(it)),
      started: open.filter(isStarted),
      going: open.filter((it) => !isStarted(it)),
    };
  }

  /**
   * Сколько из этих уроков пройдено к концу отрезка. Уроки без шагов в счёт не
   * идут: пройти их нельзя.
   */
  passed(lessons: readonly ProgramUnit[]): LessonsPassed {
    const done = this.doneBefore(this.span.to);
    const counted = lessons.filter(({ stepIds }) => stepIds.length > 0);
    const passed = counted.filter(({ stepIds }) =>
      stepIds.every((id) => done.has(id)),
    );
    return { passed: passed.length, total: counted.length };
  }

  private doneBefore(at: number): ReadonlySet<string> {
    return new Set(
      this.student
        .view()
        .steps.filter(
          (step) => step.status === 'completed' && (step.completedAt ?? 0) < at,
        )
        .map((step) => step.stepId),
    );
  }

  private has(at: number | undefined): boolean {
    return at !== undefined && at >= this.span.from && at < this.span.to;
  }
}
