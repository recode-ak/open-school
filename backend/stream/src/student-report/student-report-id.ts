import { DeterministicId } from '../deterministic-id';

/**
 * Id записи о дне студента — один у отметки школы и у записи в polis; у цели
 * учебного проекта и у цели студента основания разные. Основание менять нельзя:
 * по нему повтор узнаётся той же записью, а стирание её находит. `studentId` —
 * запись на поток, `day` — день школы, `ГГГГ-ММ-ДД`.
 */
export const StudentReportId = {
  /** День в цели учебного проекта. */
  projectDay(studentId: string, goalId: string, day: string): string {
    return new DeterministicId(
      `student-day-report:${studentId}:${goalId}:${day}`,
    ).uuid();
  },

  /** День в цели студента. */
  studentDay(studentId: string, goalId: string, day: string): string {
    return new DeterministicId(
      `student-goal-day-report:${studentId}:${goalId}:${day}`,
    ).uuid();
  },
};
