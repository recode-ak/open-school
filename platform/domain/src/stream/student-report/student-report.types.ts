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
  /**
   * Минуты студента за день. Нет — меньше одной или шаги в нескольких
   * проектах: сколько ушло на каждый, школа не знает.
   */
  readonly minutes?: number;
};

/** О чём запись: id выводит прикладной слой — он же id записи в polis. */
export type CreateStudentReport = {
  readonly uuid: string;
  readonly studentId: string;
  readonly streamId: string;
  readonly projectId: string;
  readonly goalId: string;
  readonly day: string;
};
