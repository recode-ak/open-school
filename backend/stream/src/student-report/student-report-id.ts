import { DeterministicId } from '../deterministic-id';

/**
 * Id записи о дне студента в цели учебного проекта — один у отметки школы и у
 * записи в polis. Основание менять нельзя: по нему повтор узнаётся той же
 * записью, стирание её находит, а экран отличает свою от чужой.
 */
export const StudentReportId = {
  /** `studentId` — запись на поток, `day` — день школы, `ГГГГ-ММ-ДД`. */
  of(studentId: string, goalId: string, day: string): string {
    return new DeterministicId(
      `student-day-report:${studentId}:${goalId}:${day}`,
    ).uuid();
  },
};
