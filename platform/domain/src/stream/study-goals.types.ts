import type { StreamAr } from './stream/stream.ar';

/** Id целей учёбы в polis: считаются из id школы, поэтому повтор безопасен. */
export type StudyPolisIds = {
  readonly polisId: string;
  /** Цель студента; `n` — какая она у записи по счёту, с единицы. */
  studentGoalId(studentId: string, n: number): string;
  /** Цель учебного проекта; `n` — какая она у записи для этого проекта. */
  studyGoalId(studentId: string, projectId: string, n: number): string;
};

export type StudySource = {
  readonly stream: StreamAr;
  readonly ids: StudyPolisIds;
  /** Имена людей по id: нужны, где заводится цель студента. */
  readonly names?: ReadonlyMap<string, string>;
};

/** Место в программе: урок и его проект. */
export type StudyPlace = {
  readonly projectId: string;
  readonly lessonId: string;
};
