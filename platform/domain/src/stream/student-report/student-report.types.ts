/** Сделанное студентом за день в одном учебном проекте. */
export type ProjectDay = {
  readonly projectId: string;
  /** Своих шагов этого проекта. */
  readonly steps: number;
  /** Названия уроков со своими шагами дня: закончены, начаты, идут с прежних дней. */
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
  /** Уроки проекта, пройденные к концу дня. */
  readonly lessons: LessonsPassed;
};

/** Сколько уроков пройдено и сколько всего; уроки без шагов не в счёте. */
export type LessonsPassed = {
  readonly passed: number;
  readonly total: number;
};

/** Сделанное студентом за день во всей программе и его место на конец дня. */
export type ProgramDay = {
  /** Проектов в программе. */
  readonly projects: number;
  /** Своих шагов за день. */
  readonly steps: number;
  /** Проекты с шагами дня: закончены, начаты, идут с прежних дней. */
  readonly touched: Readonly<
    Record<'finished' | 'started' | 'going', readonly ProgramProject[]>
  >;
  /** Программа пройдена к концу дня. */
  readonly isDone: boolean;
  /** Минуты студента за день, во всех проектах. Нет — меньше одной. */
  readonly minutes?: number;
};

/** Куда запись: день в цели учебного проекта или день в цели студента. */
export type StudentReportKind = 'projectDay' | 'studentDay';

/** О чём запись: id выводит прикладной слой — он же id записи в polis. */
export type CreateStudentReport = {
  readonly uuid: string;
  readonly studentId: string;
  readonly streamId: string;
  readonly goalId: string;
  readonly day: string;
} & (
  | { readonly kind: 'projectDay'; readonly projectId: string }
  | { readonly kind: 'studentDay' }
);
