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

/** Что повторяют: `meta` — чьё действие, `at` — когда нажали. */
type RetriedAct = {
  readonly meta: Record<string, string>;
  readonly at: number | undefined;
};

/**
 * Как разбор понимает отказ и что оставляет о нём в журнале. Повтор идёт раз в
 * полминуты, а журнал читает администратор, поэтому об отказе — один раз:
 * другой код или следующее действие той же записи — уже новость.
 */
export class RetryLog {
  constructor(
    private readonly logger: AppContext['logger'],
    private readonly op: string,
    private readonly begun: RetriedAct,
    /** О чём журнал уже знает — от прогона к прогону. */
    private readonly said: Set<string>,
  ) {}

  /** Записалось ли действие, неизвестно: ждать, а polis лежит — всем. */
  unclear(
    step: string,
    error: DomainError,
    who: Refuser = 'polis',
  ): RetryOutcome {
    const outcome = RetryLog.pending(error);
    return outcome === 'waits' ? this.waits(step, error, who) : outcome;
  }

  /** Кому ждать: polis лежит — всем, иначе — одному этому действию. */
  static pending({ code }: DomainError): RetryOutcome {
    return code === CoreErrors.SERVICE_UNAVAILABLE.code ? 'silent' : 'waits';
  }

  /** Решил ли отказ судьбу действия: конфликт и недоступность — нет. */
  static isSettled({ code }: DomainError): boolean {
    return !UNSETTLED.has(code);
  }

  /** Действие ждёт, хотя ответ есть: само может и не пройти — это ошибка. */
  waits(
    step: string,
    error: DomainError,
    who: Refuser = 'polis',
  ): RetryOutcome {
    // Сорвалось, а не отказало: ответа о самом действии нет
    if (error.code === CoreErrors.SERVER_INTERNAL.code) {
      this.write('warn', step, error, who);
    } else {
      this.once('error', step, error, who);
    }
    return 'waits';
  }

  /** Отказ, который всё решил: действие снимут или, если оно прошло, доведут. */
  refused(step: string, error: DomainError): void {
    this.once('warn', step, error, 'polis');
  }

  private once(
    level: 'warn' | 'error',
    step: string,
    error: DomainError,
    who: Refuser,
  ): void {
    const { meta, at } = this.begun;
    const key = [...Object.values(meta), at, step, error.code].join(':');
    if (this.said.has(key)) return;
    this.said.add(key);
    this.write(level, step, error, who);
  }

  private write(
    level: 'warn' | 'error',
    step: string,
    error: DomainError,
    who: Refuser,
  ): void {
    const { code } = error;
    this.logger[level](
      this.op,
      `${REFUSED[who]} начатому действию: ${step} — ${code}`,
      { ...this.begun.meta, step, code, error },
    );
  }
}
