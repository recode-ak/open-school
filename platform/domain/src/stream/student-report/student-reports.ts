import type { ReportEntry } from '../study-day/stream-records.types';
import type {
  OwnStudentReports,
  StudentReportLine,
} from './student-reports.types';

/**
 * Записи школы о днях студента для него самого, свежие сверху: из всего, что
 * polis знает о человеке, — только те, чей id вывела школа для этой записи на
 * поток.
 *
 * @see ./student-reports.test.ts
 */
export class StudentReports {
  constructor(private readonly own: OwnStudentReports) {}

  /** `entries` — в порядке polis: от ранних к поздним. */
  lines(entries: readonly ReportEntry[]): StudentReportLine[] {
    return entries.flatMap((entry) => this.line(entry)).reverse();
  }

  private line({
    kind,
    id,
    day,
    goal,
    words,
    erasedAt,
  }: ReportEntry): StudentReportLine[] {
    if (kind !== 'report' || goal === undefined) return [];
    const { projectId: goalId, name: project } = goal;
    if (id !== this.own.ownId(goalId, day)) return [];
    const line = { id, goalId, day, project };
    if (erasedAt !== undefined) return [{ ...line, state: 'erased' }];
    const state = this.own.askedIds.has(id) ? 'erasing' : 'shown';
    return [{ ...line, state, ...(words && { text: words.text }) }];
  }
}
