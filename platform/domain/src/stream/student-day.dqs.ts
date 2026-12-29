import type { ReadonlyAr } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import { MINUTE_MS } from './student/student.types';
import type { ProjectDay } from './student-report/student-report.types';
import { StudentSpan } from './study-day/student-span';
import type { DaySpan, ProgramUnit } from './study-day/study-day.types';

/**
 * DQS: день студента по учебным проектам — в цель какого из них и о чём
 * писать. Только свои шаги: занятие без шагов записи не даёт. Ушедший и
 * получивший исход считаются — сделанное до этого сделано. Только читает.
 *
 * @see ./student-day.dqs.test.ts
 */
export class StudentDayDqs {
  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    private readonly student: ReadonlyAr<StudentAr>,
  ) {}

  /** Проекты, где за отрезок сделаны свои шаги, в порядке программы. */
  projects(span: DaySpan): ProjectDay[] {
    if (this.student.isUnconfirmed()) return [];
    const own = new StudentSpan(this.student, span);
    const worked = new Set(own.steps.map((it) => it.stepId));
    const days = this.stream
      .view()
      .contentSnapshot.flatMap(({ projectId, projectTitle, lessons }) => {
        const units = lessons.map(({ lessonTitle: title, stepIds }) => ({
          title,
          stepIds,
        }));
        const stepIds = units.flatMap((it) => it.stepIds);
        const steps = stepIds.filter((id) => worked.has(id)).length;
        if (steps === 0) return [];
        const { finished, started, going } = own.touched(units);
        const project = own.touched([{ title: projectTitle, stepIds }]);
        const titles = (list: readonly ProgramUnit[]) =>
          list.map((it) => it.title);
        return [
          {
            projectId,
            steps,
            lessons: {
              finished: titles(finished),
              started: titles(started),
              going: titles(going),
            },
            isDone: project.finished.length > 0,
          },
        ];
      });
    const minutes = this.minutes(span);
    return days.length === 1 && minutes > 0
      ? days.map((it) => ({ ...it, minutes }))
      : days;
  }

  private minutes({ from, to }: DaySpan): number {
    return Math.floor(this.student.studyTimeWithin(from, to) / MINUTE_MS);
  }

  /** Ждёт ли polis конец урока, сделанный на отрезке: счёт неполон. */
  awaitsStep(span: DaySpan): boolean {
    return new StudentSpan(this.student, span).awaitsStep();
  }
}
