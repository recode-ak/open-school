import type { Timestamp } from 'dmg-core';
import type { AgentTokens } from './agent-usage.types';

/**
 * Цена `deepseek-flash`, $ за млн токенов — прочитано 2026-12-25:
 * https://api-docs.deepseek.com/quick_start/pricing
 */
const PRICE = {
  usual: { hit: 0.003, miss: 0.15, output: 0.6 },
  peak: { hit: 0.006, miss: 0.3, output: 1.2 },
} as const;
const PER_TOKENS = 1_000_000;

/** Часы пика по UTC, конец не входит; только будни. */
const PEAK_HOURS = [
  { from: 1, to: 4 },
  { from: 6, to: 10 },
] as const;
const SUNDAY = 0;
const SATURDAY = 6;

/**
 * Цена ответа модели. Праздников КНР, когда пика нет, не знает: в эти дни
 * расход завышен.
 */
export class DeepSeekPrice {
  /** `at` — когда поставщик ответил. */
  constructor(private readonly at: Timestamp) {}

  /** Дороже этого токены не стоят ни в какой час. */
  static highestUsd(tokens: AgentTokens): number {
    return DeepSeekPrice.at(PRICE.peak, tokens);
  }

  usd(tokens: AgentTokens): number {
    return DeepSeekPrice.at(this.isPeak() ? PRICE.peak : PRICE.usual, tokens);
  }

  private static at(
    price: AgentTokens,
    { hit, miss, output }: AgentTokens,
  ): number {
    return (
      (hit * price.hit + miss * price.miss + output * price.output) / PER_TOKENS
    );
  }

  private isPeak(): boolean {
    const moment = new Date(this.at);
    const day = moment.getUTCDay();
    if (day === SUNDAY || day === SATURDAY) return false;
    const hour = moment.getUTCHours();
    return PEAK_HOURS.some(({ from, to }) => hour >= from && hour < to);
  }
}
