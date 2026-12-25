import * as v from 'valibot';
import type { Logger } from '../logger';
import { AGENT_LOG } from './agent-log';
import type { AgentBalance, DeepSeekBalanceSpec } from './agent-usage.types';

/** https://api-docs.deepseek.com/api/get-user-balance, прочитано 2026-12-25. */
const URL = 'https://api.deepseek.com/user/balance';
const TIMEOUT_MS = 10_000;

/** Меньше этого пора пополнять: ¥15 — около $2, курс не нужен. */
const LOW = { USD: 2, CNY: 15 } as const;

const Body = v.object({
  is_available: v.boolean(),
  balance_infos: v.pipe(
    v.array(
      v.object({
        currency: v.picklist(['USD', 'CNY']),
        total_balance: v.pipe(
          v.string(),
          v.trim(),
          v.nonEmpty(),
          v.transform(Number),
          v.finite(),
        ),
      }),
    ),
    v.nonEmpty(),
  ),
});

/** Баланс DeepSeek. Не бросает: сбой — `warn` с причиной без ключа и тела. */
export class DeepSeekBalance {
  /** Ключ — только внутри функции: инспекция объекта его не покажет. */
  private readonly authorize: () => string;
  private readonly logger: Logger;

  constructor({ apiKey, logger }: DeepSeekBalanceSpec) {
    this.authorize = () => `Bearer ${apiKey}`;
    this.logger = logger;
  }

  async read(): Promise<AgentBalance | undefined> {
    let response: Response;
    let text: string;
    try {
      response = await fetch(URL, {
        // Иначе ключ уйдёт на адрес, названный в ответе.
        redirect: 'error',
        headers: { authorization: this.authorize() },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      text = await response.text();
    } catch {
      return this.unread('network');
    }
    if (!response.ok) return this.unread(`http_${response.status}`);
    const body = v.safeParse(v.pipe(v.string(), v.parseJson(), Body), text);
    if (!body.success) return this.unread('bad_body');
    const { is_available, balance_infos } = body.output;
    const amounts = balance_infos.map(({ currency, total_balance }) => ({
      currency,
      total: total_balance,
    }));
    return {
      amounts,
      low:
        !is_available ||
        amounts.every(({ currency, total }) => total < LOW[currency]),
    };
  }

  private unread(reason: string): undefined {
    this.logger.warn(AGENT_LOG, 'Баланс DeepSeek не прочитан', { reason });
  }
}
