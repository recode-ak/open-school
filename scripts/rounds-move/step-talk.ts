import type { ScriptIo } from '../script-io.types';
import type { Refusal } from './rounds-move.types';

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

/** Разговор шага с оператором: числа, отказ списком, вопрос перед записью. */
export class StepTalk {
  constructor(private readonly io: ScriptIo) {}

  say(...lines: readonly string[]): void {
    for (const line of lines) this.io.log(line);
  }

  isAgreed(question: string): boolean {
    const answer = this.io.prompt(`${question} Напиши «${YES}»: `);
    if (answer?.trim().toLowerCase() === YES) return true;
    this.io.log('Ничего не записано.');
    return false;
  }

  refuse(what: string, lines: readonly Refusal[] = []): undefined {
    this.io.error(what);
    for (const { id, why } of lines) this.io.error(`  ${id} — ${why}`);
  }
}
