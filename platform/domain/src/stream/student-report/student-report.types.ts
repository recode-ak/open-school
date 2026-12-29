/** Сделанное студентом за день или неделю в одном учебном проекте. */
export type ProjectWork = {
  readonly projectId: string;
  /** Своих шагов этого проекта. */
  readonly steps: number;
  /** Названия уроков со своими шагами отрезка: закончены, начаты, идут с прежнего. */
  readonly lessons: Readonly<
    Record<'finished' | 'started' | 'going', readonly string[]>
  >;
  /** Проект закончен этими шагами. */
  readonly isDone: boolean;
};

/** Учебный проект на своём месте в программе. */
export type ProgramProject = {
  /** Номер по порядку программы, с единицы. */
  readonly number: number;
  readonly title: string;
  /** Уроки проекта, пройденные к концу отрезка. */
  readonly lessons: LessonsPassed;
};

/** Сколько уроков пройдено и сколько всего; уроки без шагов не в счёте. */
export type LessonsPassed = {
  readonly passed: number;
  readonly total: number;
};

/** Сделанное студентом за день или неделю во всей программе и его место на конец. */
export type ProgramWork = {
  /** Проектов в программе. */
  readonly projects: number;
  /** Своих шагов за отрезок. */
  readonly steps: number;
  /** Проекты с шагами отрезка: закончены, начаты, идут с прежнего. */
  readonly touched: Readonly<
    Record<'finished' | 'started' | 'going', readonly ProgramProject[]>
  >;
  /** Программа пройдена к концу отрезка. */
  readonly isDone: boolean;
  /** Минуты студента за отрезок, во всех проектах. Нет — меньше одной. */
  readonly minutes?: number;
};

/** Куда запись и о чём: день или неделя — в цели учебного проекта или студента. */
export type StudentReportKind =
  | 'projectDay'
  | 'studentDay'
  | 'projectWeek'
  | 'studentWeek';

/** За какой срок запись. */
export type ReportPeriod = 'day' | 'week';

/** О чём запись: id выводит прикладной слой — он же id записи в polis. */
export type CreateStudentReport = {
  readonly uuid: string;
  readonly studentId: string;
  readonly streamId: string;
  readonly goalId: string;
  /** День записи, у недели — последний. */
  readonly day: string;
} & (
  | {
      readonly kind: 'projectDay' | 'projectWeek';
      readonly projectId: string;
    }
  | { readonly kind: 'studentDay' | 'studentWeek' }
);
