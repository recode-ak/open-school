import { CoreErrors, type DomainError, serializeError } from 'dmg-core';
import type { AppContext } from 'dmg-core/app';
import { UnknownRefusal } from './unknown-refusal';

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
type Level = 'warn' | 'error';

/** Что повторяют: `meta` — чьё действие, `at` — когда нажали. */
type RetriedAct = {
  readonly meta: Record<string, string>;
  readonly at: number | undefined;
};

/**
 * Что остаётся в журнале о начатом действии. Повтор идёт раз в полминуты, а
 * журнал читает администратор, поэтому о каждой причине — один раз: другой код
 * или следующее действие той же записи — уже новость.
 */
export class RetryLog {
  constructor(
    private readonly logger: AppContext['logger'],
    private readonly op: string,
    private readonly begun: RetriedAct,
    /** О чём журнал уже знает — от прогона к прогону. */
    private readonly said = new Set<string>(),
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
  private static pending({ code }: DomainError): RetryOutcome {
    return code === CoreErrors.SERVICE_UNAVAILABLE.code ? 'silent' : 'waits';
  }

  /** Решил ли отказ судьбу действия: конфликт и недоступность — нет. */
  static isSettled({ code }: DomainError): boolean {
    return !UNSETTLED.has(code);
  }

  /**
   * Действие ждёт, хотя ответ есть: само может и не пройти — это ошибка. Сбой
   * polis — не ответ о действии: предупреждение.
   */
  waits(
    step: string,
    error: DomainError,
    who: Refuser = 'polis',
  ): RetryOutcome {
    const isFault = error.code === CoreErrors.SERVER_INTERNAL.code;
    this.refusal(isFault ? 'warn' : 'error', step, error, who);
    return 'waits';
  }

  /** Отказ, который всё решил: действие снимут или, если оно прошло, доведут. */
  refused(step: string, error: DomainError): void {
    this.refusal('warn', step, error, 'polis');
  }

  /** polis действие принял, а школа свою половину не записала. */
  unwritten(error: DomainError): RetryOutcome {
    const code = UnknownRefusal.codeOf(error);
    const text = `Действие потока записано в polis, а школа свою половину не записала: ${code}`;
    this.once('warn', `unwritten:${code}`, text, { code, error });
    return RetryLog.pending(error);
  }

  /** Повтор сорвался исключением — у него кода нет, причина — его слова. */
  failed(error: unknown): RetryOutcome {
    this.once('error', `failed:${error}`, 'Начатое действие не доведено', {
      error: serializeError(error),
    });
    return 'waits';
  }

  /** Действие не доводится давно: сказать надо и тогда, когда polis молчит. */
  stuck(text: string): void {
    this.once('error', 'stuck', text, {});
  }

  private refusal(
    level: Level,
    step: string,
    error: DomainError,
    who: Refuser,
  ): void {
    const code = UnknownRefusal.codeOf(error);
    const text = `${REFUSED[who]} начатому действию: ${step} — ${code}`;
    this.once(level, `${step}:${code}`, text, { step, code, error });
  }

  private once(
    level: Level,
    reason: string,
    text: string,
    details: Record<string, unknown>,
  ): void {
    const { meta, at } = this.begun;
    const key = [...Object.values(meta), at, reason].join(':');
    if (this.said.has(key)) return;
    this.said.add(key);
    this.logger[level](this.op, text, { ...meta, ...details });
  }
}
