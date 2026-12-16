import type { Timestamp } from 'dmg-core';

/** Ввод-вывод скриптов срока без занятий: подменяется в тестах. */
export interface LapseScriptIo {
  log(line: string): void;
  error(line: string): void;
  /** Вопрос оператору; `null` — ввода нет. */
  prompt(question: string): string | null;
}

/**
 * Строка списка молчащих: поток, человек, дни простоя и срок потока, даты
 * предупреждения и записи по правилу обхода. `firstSweep` — предупреждение
 * придёт на первом обходе после момента расчёта.
 */
export type LapseRow = {
  readonly streamTitle: string;
  readonly name: string;
  readonly days: number;
  readonly term: number;
  readonly warnAt: Timestamp;
  readonly warned: boolean;
  readonly firstSweep: boolean;
  readonly recordAt: Timestamp;
};
