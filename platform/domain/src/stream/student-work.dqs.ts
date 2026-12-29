import type { ContentSnapshot } from '@o-scl/domain/course/contract';
import type { ReadonlyAr } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import { MINUTE_MS } from './student/student.types';
import type {
  ProgramProject,
  ProgramWork,
  ProjectWork,
} from './student-report/student-report.types';
import { StudentSpan } from './study-day/student-span';
import type { DaySpan, ProgramUnit } from './study-day/study-day.types';
import { StudyDayDqs } from './study-day.dqs';

type SnapshotLessons = ContentSnapshot[number]['lessons'];

/**
 * DQS: день или неделя студента для записей в polis — по учебным проектам и во всей
 * программе. Только свои шаги: занятие без шагов записи не даёт. Ушедший и
 * получивший исход считаются — сделанное до этого сделано. Всё — на конец
 * отрезка: сделанное позже слов о нём не меняет. Только читает.
 *
 * @see ./student-work.dqs.test.ts
 */
export class StudentWorkDqs {
  private readonly days: StudyDayDqs;

  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    private readonly student: ReadonlyAr<StudentAr>,
  ) {
    this.days = new StudyDayDqs(stream, [student]);
  }

  /** Проекты, где за отрезок сделаны свои шаги, в порядке программы. */
  projects(span: DaySpan): ProjectWork[] {
    if (this.student.isUnconfirmed()) return [];
    const own = new StudentSpan(this.student, span);
    const worked = new Set(own.steps.map((it) => it.stepId));
    return this.stream
      .view()
      .contentSnapshot.flatMap(({ projectId, projectTitle, lessons }) => {
        const units = StudentWorkDqs.units(lessons);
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
  }

  /** Всё сделанное и место в программе; своих шагов в ней нет — `undefined`. */
  program(span: DaySpan): ProgramWork | undefined {
    const steps = this.projects(span).reduce((sum, it) => sum + it.steps, 0);
    if (steps === 0) return undefined;
    const own = new StudentSpan(this.student, span);
    const { finished, started, going } = own.touched(this.days.projects);
    const placed = (list: readonly ProgramUnit[]) =>
      list.map((it) => this.placed(it, own));
    const minutes = this.minutes(span);
    return {
      projects: this.days.projects.length,
      steps,
      touched: {
        finished: placed(finished),
        started: placed(started),
        going: placed(going),
      },
      isDone:
        this.days.place(this.student, span).place?.status === 'programDone',
      ...(minutes > 0 && { minutes }),
    };
  }

  /** Ждёт ли polis конец урока, сделанный на отрезке: счёт неполон. */
  awaitsStep(span: DaySpan): boolean {
    return new StudentSpan(this.student, span).awaitsStep();
  }

  private placed(project: ProgramUnit, own: StudentSpan): ProgramProject {
    const index = this.days.projects.indexOf(project);
    const lessons = this.stream.view().contentSnapshot[index]?.lessons ?? [];
    return {
      number: index + 1,
      title: project.title,
      lessons: own.passed(StudentWorkDqs.units(lessons)),
    };
  }

  private minutes({ from, to }: DaySpan): number {
    return Math.floor(this.student.studyTimeWithin(from, to) / MINUTE_MS);
  }

  private static units(lessons: SnapshotLessons): ProgramUnit[] {
    return lessons.map(({ lessonTitle: title, stepIds }) => ({
      title,
      stepIds,
    }));
  }
}
