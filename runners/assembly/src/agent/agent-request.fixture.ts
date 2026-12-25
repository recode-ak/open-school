import type { AgentMessage, AgentRequest } from 'dmg-core/agent/app';

/** Запрос к модели с сообщениями `messages`; спросивший — узнаваемый uuid. */
export const ASKED_BY = '7f0a2c11-5b1e-4d5a-9c55-0d6f3a1b2c3d';

export const requestOf = (...messages: AgentMessage[]): AgentRequest => ({
  system: 'Ты помощник.',
  askedBy: ASKED_BY,
  messages,
  tools: [
    {
      name: 'stream__listOwnStudents',
      description: 'Мои записи',
      input: { type: 'object', properties: {} },
    },
  ],
});
