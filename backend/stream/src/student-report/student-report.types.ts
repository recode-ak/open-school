import type { DaySpan, StudentReportAr } from '@o-scl/domain/stream';

/** Что говорит запись: слова и, у дня в цели студента, минуты дня. */
export type ReportWords = {
  readonly text: string;
  readonly minutes?: number;
};

/** Запись, которую пора сделать: отметка, о ком и что сказать. */
export type DueReport = {
  readonly record: StudentReportAr;
  readonly personId: string;
  readonly span: DaySpan;
  readonly words: ReportWords;
};

/** Запись, готовая для polis; как назвать дни, решает срок. */
export type ReportToSend = {
  readonly about: {
    readonly reportId: string;
    readonly polisId: string;
    readonly goalId: string;
    readonly personId: string;
  };
  /** День записи, у недели — последний. */
  readonly day: string;
  readonly span: DaySpan;
  readonly words: ReportWords;
};
