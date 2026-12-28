import {
  EraseReportUcDef,
  ListReportsUcDef,
  RecordAppReportUcDef,
  ReportErrors,
  ReportsModuleDef,
} from '@o-scl/domain/reports/contract';
import { type DomainError, err, ok } from 'dmg-core';
import { StubFacade } from 'dmg-core/testing';

/** Запись отчётности, как её держит заглушка. */
type StubReport = {
  readonly polisId: string;
  readonly day: string;
  readonly text: string;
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
    .answer(RecordAppReportUcDef, ({ reportId, polisId, day, text }) => {
      const refused = this.refused('recordAppReport');
      if (refused) return refused;
      const known = this.reports.get(reportId);
      if (known?.erased) return ReportErrors.ERASED.err();
      if (known && known.text !== text) {
        return ReportErrors.ID_TAKEN.err({ reportId });
      }
      if (known) return ok({ recorded: false });
      this.reports.set(reportId, { polisId, day, text, erased: false });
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
        .filter(([, it]) => it.polisId === polisId)
        .map(([id, it]) => ({
          kind: 'report',
          id,
          day: it.day,
          at: 0,
          app: 'open-school',
          polis: { polisId: it.polisId, name: 'Поток' },
          ...(it.erased
            ? { erasedAt: 1 }
            : { words: { text: it.text, at: 0 } }),
        }));
      return ok({ entries });
    });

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
