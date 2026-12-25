import type { AgentModel, AgentReply, AgentRequest } from 'dmg-core/agent/app';
import { AnswerText } from './answer-text';

/** Одно сообщение Telegram, в единицах UTF-16. */
const LONGEST = 4096;

/**
 * Модель агента школы — обёртка порта: чистит и укорачивает текст ответа и после `stop()`
 * не берёт новых вопросов.
 */
export class SchoolAgentModel implements AgentModel {
  private stopped = false;

  constructor(private readonly model: AgentModel) {}

  /**
   * Бот останавливается: новый вопрос — сразу неудача, начатый идёт до конца.
   */
  stop(): void {
    this.stopped = true;
  }

  async reply(request: AgentRequest, signal: AbortSignal): Promise<AgentReply> {
    // Последним стоит вопрос человека — модель о нём ещё не спрашивали.
    const fresh = request.messages.at(-1)?.role === 'user';
    if (this.stopped && fresh) return { kind: 'failed', reason: 'stopped' };
    const reply = await this.model.reply(request, signal);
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
