import { ReportErrors } from '@o-scl/domain/reports/contract';
import type { ReportSettlement } from '@o-scl/domain/stream';
import { CoreErrors, type DomainError } from 'dmg-core';
import { ServiceUnavailable } from 'dmg-core/app';

/** Отказ polis на запись или стирание: что он значит для отметки школы. */
export class ReportRefusal {
  constructor(private readonly error: DomainError) {}

  /** polis молчит — запись ждёт следующего прогона, в журнале без стека. */
  throwIfSilent(): void {
    if (this.error.code === CoreErrors.SERVICE_UNAVAILABLE.code) {
      throw new ServiceUnavailable('polis');
    }
  }

  /** Чем кончается запись; `undefined` — повторить позже. */
  settlement(): ReportSettlement | undefined {
    switch (this.error.code) {
      // Наша запись уже лежит: слова не правим
      case ReportErrors.ID_TAKEN.code:
        return 'sent';
      case ReportErrors.ERASED.code:
        return 'erased';
      case ReportErrors.DAY_LATE.code:
        return 'skipped';
      default:
        return undefined;
    }
  }

  /** Записи в polis нет: стирать нечего, и писать её больше не надо. */
  isMissing(): boolean {
    return this.error.code === ReportErrors.NOT_FOUND.code;
  }
}
