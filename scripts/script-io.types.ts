/** Ввод-вывод скрипта, который говорит с оператором: в тестах подменяется. */
export interface ScriptIo {
  log(line: string): void;
  error(line: string): void;
  /** Вопрос оператору; `null` — ввода нет. */
  prompt(question: string): string | null;
}
