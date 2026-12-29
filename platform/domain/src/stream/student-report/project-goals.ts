import type { StudentGoal } from '../student/student.state';

/**
 * Цели учебных проектов одной записи на поток в polis: в какую писать о дне и
 * чья это цель. Закрытая тоже годится: проект закончен в тот же день.
 *
 * @see ./project-goals.test.ts
 */
export class ProjectGoals {
  private readonly projects: StudentGoal['projects'];

  /** `goals` — от старых к новым, как в `StudentAr.study`. */
  constructor(goals: readonly StudentGoal[]) {
    this.projects = goals.flatMap((it) => it.projects);
  }

  /** Последняя цель проекта; ещё не заведена — `undefined`. */
  latest(projectId: string): string | undefined {
    return this.projects.findLast((it) => it.projectId === projectId)?.goalId;
  }

  /** Учебный проект цели; цель не этой записи — `undefined`. */
  projectOf(goalId: string): string | undefined {
    return this.projects.find((it) => it.goalId === goalId)?.projectId;
  }
}
