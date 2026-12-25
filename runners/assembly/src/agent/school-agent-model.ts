import { QUESTIONS_PER_DAY } from '@o-scl/domain';
import type { AgentModel, AgentReply, AgentRequest } from 'dmg-core/agent/app';
import type { AgentUsage } from './agent-usage';
import { AnswerText } from './answer-text';

/** Одно сообщение Telegram, в единицах UTF-16. */
const LONGEST = 4096;

/** Обращений к модели на вопрос: столько же получает модуль агента. */
export const REQUESTS_PER_QUESTION = 8;

/** Вызовов инструментов за один ответ модели. */
const CALLS_PER_REPLY = 16;

const LIMIT_REACHED = `На сегодня это всё: ${QUESTIONS_PER_DAY} вопросов в день. Завтра можно снова.`;

/**
 * Модель агента школы — обёртка порта: держит предел дня и считает неудачи,
 * чистит и укорачивает текст ответа, после `stop()` не берёт новых вопросов.
 * Без `usage` (модель выключена) не считает.
 */
export class SchoolAgentModel implements AgentModel {
  private stopped = false;
  /** Вопросы, неудача которых уже посчитана: `signal` у вопроса свой. */
  private readonly failures = new WeakSet<AbortSignal>();

  constructor(
    private readonly model: AgentModel,
    private readonly usage?: Pick<AgentUsage, 'ask' | 'failed'>,
  ) {}

  /**
   * Бот останавливается: новый вопрос — сразу неудача, начатый идёт до конца.
   */
  stop(): void {
    this.stopped = true;
  }

  async reply(request: AgentRequest, signal: AbortSignal): Promise<AgentReply> {
    // Последним стоит вопрос человека — модель о нём ещё не спрашивали.
    if (request.messages.at(-1)?.role === 'user') {
      if (this.stopped) return { kind: 'failed', reason: 'stopped' };
      const refusal = await this.refusal(request.askedBy, signal);
      if (refusal !== undefined) return refusal;
    }
    let reply: AgentReply;
    try {
      reply = this.fit(await this.model.reply(request, signal));
    } catch (error) {
      await this.failed(signal);
      throw error;
    }
    if (this.isFailure(reply, request)) await this.failed(signal);
    return reply;
  }

  /** Учитывает новый вопрос; `undefined` — модель можно спрашивать. */
  private async refusal(
    askedBy: string,
    signal: AbortSignal,
  ): Promise<AgentReply | undefined> {
    if (this.usage === undefined) return undefined;
    // Срок во время инструментов выходит между обращениями: иначе не узнать.
    signal.addEventListener('abort', () => void this.failed(signal), {
      once: true,
    });
    const admission = await this.usage.ask(askedBy);
    if (admission === 'limit') return { kind: 'text', text: LIMIT_REACHED };
    if (admission === 'unknown') {
      await this.failed(signal);
      return { kind: 'failed', reason: 'unknown_asker' };
    }
    return signal.aborted ? { kind: 'failed', reason: 'aborted' } : undefined;
  }

  /** Неудача вопроса — одна, сколько бы причин ни совпало. */
  private async failed(signal: AbortSignal): Promise<void> {
    if (this.failures.has(signal)) return;
    this.failures.add(signal);
    await this.usage?.failed();
  }

  private isFailure(reply: AgentReply, { messages }: AgentRequest): boolean {
    if (reply.kind !== 'calls') return reply.kind === 'failed';
    const asked = messages.findLastIndex(({ role }) => role === 'user');
    const request =
      messages.slice(asked).filter(({ role }) => role === 'agent').length + 1;
    // Вызовы последнего обращения модуль не исполнит — ответа не будет.
    return reply.calls.length === 0 || request >= REQUESTS_PER_QUESTION;
  }

  /** Ответ в границах: чистый короткий текст, не больше 16 вызовов. */
  private fit(reply: AgentReply): AgentReply {
    if (reply.kind === 'calls') {
      // Лишние отброшены до истории: модель видит только исполненное.
      return { ...reply, calls: reply.calls.slice(0, CALLS_PER_REPLY) };
    }
    if (reply.kind !== 'text') return reply;
    const answer = AnswerText.of(reply.text);
    return answer.isEmpty()
      ? { kind: 'failed', reason: 'empty' }
      : { kind: 'text', text: this.fitted(answer.toString()) };
  }

  /** Человек видит одно сообщение — и помнить разговор должен не больше. */
  private fitted(text: string): string {
    if (text.length <= LONGEST) return text;
    // Половина знака на срезе — не знак.
    return `${text.slice(0, LONGEST - 1).replace(/[\uD800-\uDBFF]$/, '')}…`;
  }
}
