import { CoreErrors, type DomainError } from 'dmg-core';
import type { AppContext } from 'dmg-core/app';

/**
 * Что с начатым после повтора: доведено до ответа, осталось ждать, polis лежит,
 * чужими руками сделано.
 */
export type RetryOutcome = 'settled' | 'waits' | 'silent' | 'skipped';

/** Отказы шага, которые ничего не решили: повтор ещё может пройти. */
const UNSETTLED: ReadonlySet<string> = new Set([
  CoreErrors.SERVICE_UNAVAILABLE.code,
  CoreErrors.VERSION_CONFLICT.code,
]);

/** Чей отказ: по нему ищут, где чинить. */
const REFUSED = {
  polis: 'polis отказал',
  school: 'школа отказала',
} as const;
type Refuser = keyof typeof REFUSED;

/** Как разбор понимает отказ и что оставляет о нём в журнале. */
export class RetryLog {
  /** `meta` — чьё действие. */
  constructor(
    private readonly logger: AppContext['logger'],
    private readonly op: string,
    private readonly meta: Record<string, string>,
  ) {}

  /** Записалось ли действие, неизвестно: ждать, а polis лежит — всем. */
  unclear(
    step: string,
    error: DomainError,
    who: Refuser = 'polis',
  ): RetryOutcome {
    const outcome = RetryLog.pending(error);
    if (outcome === 'waits') this.refused(step, error, who);
    return outcome;
  }

  /** Кому ждать: polis лежит — всем, иначе — одному этому действию. */
  static pending({ code }: DomainError): RetryOutcome {
    return code === CoreErrors.SERVICE_UNAVAILABLE.code ? 'silent' : 'waits';
  }

  /** `false` — отказ ничего не решил: повтор ещё может пройти. */
  refused(step: string, error: DomainError, who: Refuser = 'polis'): boolean {
    const { code } = error;
    this.logger.warn(
      this.op,
      `${REFUSED[who]} начатому действию: ${step} — ${code}`,
      { ...this.meta, step, code, error },
    );
    return !UNSETTLED.has(code);
  }
}
