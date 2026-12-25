/** Чтение, которое зовёт модель: имя инструмента и вход. */
export type AgentRead = { readonly tool: string; readonly input: object };

/** Чтение и ответ на него — текстом, как он ушёл модели. */
export type AgentSeen = { readonly read: AgentRead; readonly text: string };
