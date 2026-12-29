/** Пути файлов отметок о записях дней студентов. */
export type StudentReportFiles = {
  /** Дни в целях учебных проектов — их читает и `v0.40.0`. */
  readonly projectDays: string;
  /** Записи в целях студентов. */
  readonly studentGoals: string;
};
