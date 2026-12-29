import {
  type DaySpan,
  ProgramDayText,
  ProjectDayText,
  type StudentDayDqs,
  type StudentReportAr,
} from '@o-scl/domain/stream';
import type { ReportWords } from './student-report.types';

/**
 * Что сказать в записи о дне: у цели учебного проекта — уроки, у цели студента
 * — место в программе и минуты. Считает заново на конец того дня, поэтому
 * повтор через неделю говорит то же, что первая попытка.
 *
 * @see ./job/sync-student-reports.job.test.ts
 */
export class StudentReportWords {
  constructor(
    private readonly day: StudentDayDqs,
    private readonly span: DaySpan,
  ) {}

  /** Шагов того дня не нашлось — `undefined`: говорить не о чем. */
  of(record: StudentReportAr): ReportWords | undefined {
    return record.kind() === 'studentDay'
      ? this.program()
      : this.project(record.view().projectId);
  }

  /** Минуты — только здесь: в обеих записях читатель сложил бы их вдвое. */
  private program(): ReportWords | undefined {
    const program = this.day.program(this.span);
    if (program === undefined) return undefined;
    const { minutes } = program;
    const text = new ProgramDayText(program).text();
    return { text, ...(minutes !== undefined && { minutes }) };
  }

  private project(projectId: string | undefined): ReportWords | undefined {
    const project = this.day
      .projects(this.span)
      .find((it) => it.projectId === projectId);
    return project && { text: new ProjectDayText(project).text() };
  }
}
