import type { ScriptIo } from './script-io.types';

/** Разговор скрипта в терминале. */
export class TerminalIo implements ScriptIo {
  log(line: string): void {
    console.log(line);
  }

  error(line: string): void {
    console.error(line);
  }

  prompt(question: string): string | null {
    return prompt(question);
  }
}
