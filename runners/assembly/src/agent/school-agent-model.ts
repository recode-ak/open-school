import type { AgentModel, AgentReply, AgentRequest } from 'dmg-core/agent/app';
import { AnswerText } from './answer-text';

/**
 * Модель агента школы — обёртка порта: чистит текст ответа и после `stop()`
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
      : { kind: 'text', text: answer.toString() };
  }
}
