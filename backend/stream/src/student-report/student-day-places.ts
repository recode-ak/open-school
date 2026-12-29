import {
  type CreateStudentReport,
  ReportGoals,
  type StudentAr,
  type StudentReportAr,
} from '@o-scl/domain/stream';
import { StudentReportId } from './student-report-id';

/**
 * Куда записать день студента: в цель каждого учебного проекта с шагами и в
 * цель студента. Уже начатое не повторяет.
 *
 * @see ./job/sync-student-reports.job.test.ts
 */
export class StudentDayPlaces {
  private readonly goals: ReportGoals;
  private readonly begun: readonly StudentReportAr[];

  /** `known` — отметки этого дня, можно и о других студентах. */
  constructor(
    private readonly student: StudentAr,
    private readonly day: string,
    known: readonly StudentReportAr[],
  ) {
    this.goals = new ReportGoals(student.study().goals);
    this.begun = known.filter((it) => it.view().studentId === student.uuid);
  }

  /** Есть ли у проекта цель; нет — учёба в polis ещё не заведена. */
  hasGoal(projectId: string): boolean {
    return this.goals.ofProject(projectId) !== undefined;
  }

  /** Записи, которых ещё нет, — о дне с шагами в этих проектах. */
  missing(projectIds: readonly string[]): CreateStudentReport[] {
    return [
      ...projectIds.flatMap((it) => this.projectDay(it)),
      ...this.studentDay(projectIds),
    ];
  }

  private projectDay(projectId: string): CreateStudentReport[] {
    const goalId = this.goals.ofProject(projectId);
    const isBegun = this.begun.some(
      (it) => it.kind() === 'projectDay' && it.view().projectId === projectId,
    );
    if (goalId === undefined || isBegun) return [];
    const uuid = StudentReportId.projectDay(
      this.student.uuid,
      goalId,
      this.day,
    );
    return [{ ...this.about(uuid, goalId), kind: 'projectDay', projectId }];
  }

  /**
   * День, начатый `v0.40.0`, остаётся без записи в цели студента: минуты его
   * уже в цели проекта, а прошлого школа не дописывает (D-DEBT-80).
   */
  private studentDay(projectIds: readonly string[]): CreateStudentReport[] {
    const goalId = this.goals.ofStudent(projectIds);
    const isBegun = this.begun.some(
      (it) => it.kind() === 'studentDay' || it.isFromEarlierVersion(),
    );
    if (goalId === undefined || isBegun) return [];
    const uuid = StudentReportId.studentDay(
      this.student.uuid,
      goalId,
      this.day,
    );
    return [{ ...this.about(uuid, goalId), kind: 'studentDay' }];
  }

  private about(uuid: string, goalId: string) {
    const { uuid: studentId } = this.student;
    const { streamId } = this.student.view();
    return { uuid, studentId, streamId, goalId, day: this.day };
  }
}
