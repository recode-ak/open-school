import type { AgentTokens } from './agent-usage.types';

/** Настройка `DeepSeekModel`. */
export type DeepSeekModelSpec = {
  /** Ключ API: окружение читает точка входа раннера (ARC-09). */
  readonly apiKey: string;
  /** Токены каждого посчитанного ответа, в том числе негодного человеку, и `signal` его вопроса. */
  readonly spent?: (tokens: AgentTokens, signal: AbortSignal) => void;
  /**
   * Настройки пробы. Не заданы — в запросе их нет, действуют умолчания
   * поставщика: размышление включено, вывод — до 64K токенов.
   */
  readonly thinking?: 'enabled' | 'disabled';
  readonly maxTokens?: number;
  /** Отправка запроса; не задана — `fetch`. Проба держит здесь предел денег. */
  readonly fetch?: (url: string, init: RequestInit) => Promise<Response>;
};

/** Почему модель выключена: ключа нет или он не встанет в заголовок запроса. */
export type DisabledReason = 'no_key' | 'bad_key';

/** Сообщение запроса Chat Completions. */
export type DeepSeekMessage =
  | { readonly role: 'system' | 'user'; readonly content: string }
  | {
      readonly role: 'assistant';
      readonly content?: string | null | undefined;
      readonly reasoning_content?: string | null | undefined;
      readonly tool_calls: readonly {
        readonly id: string;
        readonly type: 'function';
        readonly function: {
          readonly name: string;
          readonly arguments: string;
        };
      }[];
    }
  | {
      readonly role: 'tool';
      readonly tool_call_id: string;
      readonly content: string;
    };

/** Ответ поставщика, дочитанный до конца; у отказа текста нет. */
export type DeepSeekResponse = {
  readonly ok: boolean;
  readonly status: number;
  readonly headers: Headers;
  readonly text: string;
};
