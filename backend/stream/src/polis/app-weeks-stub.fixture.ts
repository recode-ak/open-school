import { ReportErrors } from '@o-scl/domain/reports/contract';
import { CoreErrors, type DomainError, err, ok } from 'dmg-core';
import type { AppWeek, AppWeeks } from './app-weeks.types';

const FIELDS: readonly string[] = [
  'reportId',
  'polisId',
  'goalId',
  'personId',
  'from',
  'to',
  'text',
] satisfies (keyof AppWeek)[];

/**
 * Недели polis для тестов заданий: ведёт себя как `recordAppWeek` — повтор того
 * же ничего не добавляет, хоть что-то другое под тем же id — `REPORT_ID_TAKEN`,
 * стёртое не переписывается, человек без цели и незнакомое поле — отказ входа.
 */
export class AppWeeksStub implements AppWeeks {
  /** Принятые недели по порядку — ровно то, что прислала школа. */
  readonly accepted: AppWeek[] = [];
  /** Все вызовы, и отказанные. */
  readonly sent: AppWeek[] = [];
  private readonly erased = new Set<string>();
  private readonly refusals: { error: DomainError; about?: string }[] = [];

  record: AppWeeks['record'] = async (week) => {
    this.sent.push(week);
    const { goalId, polisId } = week;
    const refusal = this.refusals.find(
      ({ about }) => about === undefined || about === (goalId ?? polisId),
    );
    if (refusal) return err(refusal.error);
    if (!AppWeeksStub.isValid(week)) {
      return CoreErrors.INPUT_VALIDATION.err({ issues: [] });
    }
    const { reportId } = week;
    if (this.erased.has(reportId)) return ReportErrors.ERASED.err();
    const known = this.accepted.find((it) => it.reportId === reportId);
    if (known === undefined) {
      this.accepted.push(week);
      return ok({ recorded: true });
    }
    return Bun.deepEquals(known, week)
      ? ok({ recorded: false })
      : ReportErrors.ID_TAKEN.err({ reportId });
  };

  /** Отказывать, пока не `restore`; с `about` — только этой цели или полису. */
  refuse(error: DomainError, about?: string): void {
    this.refusals.push({ error, ...(about && { about }) });
  }

  restore(): void {
    this.refusals.length = 0;
  }

  erase(reportId: string): void {
    this.erased.add(reportId);
  }

  private static isValid(week: AppWeek): boolean {
    const { goalId, personId, from, to, text } = week;
    return (
      Object.keys(week).every((it) => FIELDS.includes(it)) &&
      (personId === undefined || goalId !== undefined) &&
      from <= to &&
      text.trim() !== '' &&
      text.length <= 4000
    );
  }
}
