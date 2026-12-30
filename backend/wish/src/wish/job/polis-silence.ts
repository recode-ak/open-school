import { CoreErrors, type DomainError } from 'dmg-core';
import type { Logger } from 'dmg-core/app';

/**
 * Молчание polis глазами задания: прогон раз в час, а строка в журнале — одна,
 * пока polis не ответит. Прочий отказ — не молчание, его считает прогон.
 */
export class PolisSilence {
  private isTold = false;

  constructor(
    private readonly log: {
      readonly logger: Logger;
      readonly name: string;
      /** Что будет, когда polis ответит. */
      readonly later: string;
    },
  ) {}

  /** Отказ — молчание? */
  isIn({ code }: DomainError): boolean {
    if (code !== CoreErrors.SERVICE_UNAVAILABLE.code) return false;
    const { logger, name, later } = this.log;
    if (!this.isTold) logger.warn(name, `polis не отвечает: ${later}`);
    this.isTold = true;
    return true;
  }

  /** Polis ответил. */
  over(): void {
    this.isTold = false;
  }
}
