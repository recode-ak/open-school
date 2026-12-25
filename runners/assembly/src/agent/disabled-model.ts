import type { AgentModel, AgentReply } from 'dmg-core/agent/app';
import type { DisabledReason } from './agent.types';

/** Модель без ключа: каждый вопрос — неудача, остальной бот работает. */
export class DisabledModel implements AgentModel {
  constructor(readonly reason: DisabledReason) {}

  async reply(): Promise<AgentReply> {
    return { kind: 'failed', reason: this.reason };
  }
}
