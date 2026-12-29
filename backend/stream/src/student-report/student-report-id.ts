import { DeterministicId } from '../deterministic-id';

/**
 * Id записи о дне или неделе студента — один у отметки школы и у записи в
 * polis. Дни и недели там в одном пространстве, поэтому у каждого рода своё
 * основание. Основание менять нельзя:
 * по нему повтор узнаётся той же записью, а стирание её находит. `studentId` —
 * запись на поток, `day` — день школы, `ГГГГ-ММ-ДД`, у недели
 * — последний.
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

  /** Неделя в цели учебного проекта. */
  projectWeek(studentId: string, goalId: string, lastDay: string): string {
    return new DeterministicId(
      `student-week-report:${studentId}:${goalId}:${lastDay}`,
    ).uuid();
  },

  /** Неделя в цели студента. */
  studentWeek(studentId: string, goalId: string, lastDay: string): string {
    return new DeterministicId(
      `student-goal-week-report:${studentId}:${goalId}:${lastDay}`,
    ).uuid();
  },
};
