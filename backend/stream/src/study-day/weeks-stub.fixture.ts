import {
  RecordAppWeekUcDef,
  ReportErrors,
  ReportsModuleDef,
} from '@o-scl/domain/reports/contract';
import { type DomainError, err, type InputOf, ok } from 'dmg-core';
import { StubFacade } from 'dmg-core/testing';

type AppWeek = InputOf<typeof RecordAppWeekUcDef>;

/**
 * Недели «Отчётности» polis для тестов заданий: повтор того же ничего не
 * добавляет, хоть что-то другое под тем же id — `REPORT_ID_TAKEN`. Настоящий
 * сервис — в тестах сборки.
 */
export class WeeksStub {
  /** Принятые недели по порядку — ровно то, что прислала школа. */
  readonly accepted: AppWeek[] = [];
  /** Все вызовы, и отказанные. */
  readonly sent: AppWeek[] = [];
  private readonly refusals: { error: DomainError; about?: string }[] = [];

  readonly facade = new StubFacade(ReportsModuleDef).answer(
    RecordAppWeekUcDef,
    (week) => {
      this.sent.push(week);
      const { reportId, goalId, polisId } = week;
      const refusal = this.refusals.find(
        ({ about }) => about === undefined || about === (goalId ?? polisId),
      );
      if (refusal) return err(refusal.error) as never;
      const known = this.accepted.find((it) => it.reportId === reportId);
      if (known === undefined) {
        this.accepted.push(week);
        return ok({ recorded: true });
      }
      return Bun.deepEquals(known, week)
        ? ok({ recorded: false })
        : ReportErrors.ID_TAKEN.err({ reportId });
    },
  );

  /** Отказывать, пока не `restore`; с `about` — только этой цели или полису. */
  refuse(error: DomainError, about?: string): void {
    this.refusals.push({ error, ...(about && { about }) });
  }

  restore(): void {
    this.refusals.length = 0;
  }
}
