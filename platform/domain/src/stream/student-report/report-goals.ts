import type { StudentGoal } from '../student/student.state';

/**
 * Цели одной записи на поток в polis: в какую писать о дне. Закрытая тоже
 * годится: проект закончен или студент ушёл в тот же день.
 *
 * @see ./report-goals.test.ts
 */
export class ReportGoals {
  /** `goals` — цели студента от старых к новым, как в `StudentAr.study`. */
  constructor(private readonly goals: readonly StudentGoal[]) {}

  /** Последняя цель проекта; ещё не заведена — `undefined`. */
  ofProject(projectId: string): string | undefined {
    return this.goals
      .flatMap((it) => it.projects)
      .findLast((it) => it.projectId === projectId)?.goalId;
  }

  /**
   * Цель студента, в которой лежат эти проекты; они в разных — последняя.
   * Ни у одного проекта цели ещё нет — `undefined`.
   */
  ofStudent(projectIds: readonly string[]): string | undefined {
    const ids = new Set(projectIds);
    return this.goals.findLast(({ projects }) =>
      projects.some((it) => ids.has(it.projectId)),
    )?.goalId;
  }
}
