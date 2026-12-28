import {
  EraseReportUcDef,
  ListReportsUcDef,
  RecordAppReportUcDef,
  ReportErrors,
  ReportsModuleDef,
} from '@o-scl/domain/reports/contract';
import { type DomainError, err, ok } from 'dmg-core';
import { StubFacade } from 'dmg-core/testing';

/** Запись отчётности, как её держит заглушка: вход целиком, как пришёл. */
type StubReport = {
  readonly input: {
    readonly reportId: string;
    readonly polisId: string;
    readonly day: string;
    readonly text: string;
  };
  erased: boolean;
};

/**
 * «Отчётность» polis для тестов операций школы: ведёт себя как сервис — повтор
 * с теми же словами ничего не добавляет, другими словами — `REPORT_ID_TAKEN`,
 * стёртое не переписывается. Настоящий сервис — в тестах сборки.
 */
export class ReportsStub {
  readonly reports = new Map<string, StubReport>();
  private readonly called: string[] = [];
  private readonly refusals = new Map<string, DomainError>();

  readonly facade = new StubFacade(ReportsModuleDef)
    .answer(RecordAppReportUcDef, (input) => {
      const { reportId, text } = input;
      const refused = this.refused('recordAppReport');
      if (refused) return refused;
      const known = this.reports.get(reportId);
      if (known?.erased) return ReportErrors.ERASED.err();
      if (known && known.input.text !== text) {
        return ReportErrors.ID_TAKEN.err({ reportId });
      }
      if (known) return ok({ recorded: false });
      this.reports.set(reportId, { input, erased: false });
      return ok({ recorded: true });
    })
    .answer(EraseReportUcDef, ({ reportId }) => {
      const refused = this.refused('eraseReport');
      if (refused) return refused;
      const known = this.reports.get(reportId);
      if (!known) return ReportErrors.NOT_FOUND.err({ reportId });
      known.erased = true;
      return ok({});
    })
    .answer(ListReportsUcDef, ({ polisId }) => {
      const refused = this.refused('listReports');
      if (refused) return refused;
      const entries = [...this.reports]
        .filter(([, it]) => it.input.polisId === polisId)
        .map(([id, it]) => ({
          kind: 'report',
          id,
          day: it.input.day,
          at: 0,
          app: 'open-school',
          polis: { polisId: it.input.polisId, name: 'Поток' },
          ...(it.erased
            ? { erasedAt: 1 }
            : { words: { text: it.input.text, at: 0 } }),
        }));
      return ok({ entries });
    });

  /** Запись, которая уже лежит в polis до прогона. */
  put(
    reportId: string,
    {
      erased,
      ...words
    }: { polisId: string; day: string; text: string; erased: boolean },
  ): void {
    this.reports.set(reportId, { input: { reportId, ...words }, erased });
  }

  /** Входы принятых записей — ровно то, что прислала школа. */
  get inputs(): readonly StubReport['input'][] {
    return [...this.reports.values()].map((it) => it.input);
  }

  /** Следующие вызовы операции отвечают отказом, пока не `restore`. */
  refuse(name: string, error: DomainError): this {
    this.refusals.set(name, error);
    return this;
  }

  restore(): void {
    this.refusals.clear();
  }

  /** Имена вызванных операций по порядку. */
  get calls(): readonly string[] {
    return this.called;
  }

  /** Отказ, заданный `refuse`, — готовым ответом. */
  private refused(name: string): never | undefined {
    this.called.push(name);
    const refusal = this.refusals.get(name);
    return refusal && (err(refusal) as never);
  }
}
