import {
  type CreateStudentReport,
  ReportGoals,
  type ReportPeriod,
  type StudentAr,
  type StudentReportAr,
} from '@o-scl/domain/stream';
import { StudentReportId } from './student-report-id';

/**
 * Куда записать день или неделю студента: в цель каждого учебного проекта с
 * шагами и в цель студента. Уже начатое не повторяет.
 *
 * @see ./job/sync-student-reports.job.test.ts
 */
export class StudentReportPlaces {
  private readonly goals: ReportGoals;
  private readonly begun: readonly StudentReportAr[];

  /** `known` — отметки этого дня, можно и о других студентах, и другого срока. */
  constructor(
    private readonly student: StudentAr,
    private readonly period: ReportPeriod,
    private readonly day: string,
    known: readonly StudentReportAr[],
  ) {
    this.goals = new ReportGoals(student.study().goals);
    this.begun = known.filter(
      (it) => it.view().studentId === student.uuid && it.period() === period,
    );
  }

  /** Есть ли у проекта цель; нет — учёба в polis ещё не заведена. */
  hasGoal(projectId: string): boolean {
    return this.goals.ofProject(projectId) !== undefined;
  }

  /** Записи, которых ещё нет, — о сроке с шагами в этих проектах. */
  missing(projectIds: readonly string[]): CreateStudentReport[] {
    return [
      ...projectIds.flatMap((it) => this.inProject(it)),
      ...this.inStudent(projectIds),
    ];
  }

  private inProject(projectId: string): CreateStudentReport[] {
    const kind = this.period === 'day' ? 'projectDay' : 'projectWeek';
    const goalId = this.goals.ofProject(projectId);
    const isBegun = this.begun.some(
      (it) => it.kind() === kind && it.view().projectId === projectId,
    );
    if (goalId === undefined || isBegun) return [];
    return [{ ...this.about(kind, goalId), kind, projectId }];
  }

  /**
   * День, начатый `v0.40.0`, остаётся без записи в цели студента: минуты его
   * уже в цели проекта, а прошлого школа не дописывает (D-DEBT-80).
   */
  private inStudent(projectIds: readonly string[]): CreateStudentReport[] {
    const kind = this.period === 'day' ? 'studentDay' : 'studentWeek';
    const goalId = this.goals.ofStudent(projectIds);
    const isBegun = this.begun.some(
      (it) => it.kind() === kind || it.isFromEarlierVersion(),
    );
    if (goalId === undefined || isBegun) return [];
    return [{ ...this.about(kind, goalId), kind }];
  }

  private about(kind: CreateStudentReport['kind'], goalId: string) {
    const { uuid: studentId } = this.student;
    const { streamId } = this.student.view();
    const uuid = StudentReportId[kind](studentId, goalId, this.day);
    return { uuid, studentId, streamId, goalId, day: this.day };
  }
}
