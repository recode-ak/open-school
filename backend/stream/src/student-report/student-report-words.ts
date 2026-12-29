import {
  type DaySpan,
  ProgramText,
  ProjectDayText,
  ProjectWeekText,
  type ReportPeriod,
  type StudentReportAr,
  type StudentWorkDqs,
} from '@o-scl/domain/stream';
import type { ReportWords } from './student-report.types';

/**
 * Что сказать в записи: у цели учебного проекта — уроки, у цели студента —
 * место в программе и, о дне, минуты. Считает заново на конец того дня или
 * недели, поэтому повтор говорит то же, что первая попытка.
 *
 * @see ./job/sync-student-reports.job.test.ts
 */
export class StudentReportWords {
  constructor(
    private readonly studied: StudentWorkDqs,
    private readonly span: DaySpan,
  ) {}

  /** Шагов на этом отрезке не нашлось — `undefined`: говорить не о чем. */
  of(record: StudentReportAr): ReportWords | undefined {
    const period = record.period();
    if (period === undefined) return undefined;
    const { projectId } = record.view();
    return projectId === undefined
      ? this.program(period)
      : this.project(projectId, period);
  }

  /** Минуты — только здесь: в обеих записях читатель сложил бы их вдвое. */
  private program(period: ReportPeriod): ReportWords | undefined {
    const program = this.studied.program(this.span);
    if (program === undefined) return undefined;
    // У недели минут нет: polis их не принимает
    const minutes = period === 'day' ? program.minutes : undefined;
    const text = new ProgramText(program).text();
    return { text, ...(minutes !== undefined && { minutes }) };
  }

  private project(
    projectId: string,
    period: ReportPeriod,
  ): ReportWords | undefined {
    const work = this.studied
      .projects(this.span)
      .find((it) => it.projectId === projectId);
    if (work === undefined) return undefined;
    const words =
      period === 'day' ? new ProjectDayText(work) : new ProjectWeekText(work);
    return { text: words.text() };
  }
}
