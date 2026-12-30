import type { RoundsMoveArgs } from './rounds-move.types';

/** Разбор вызова `rounds-move`: незнакомое и неполное — отказ, не догадка. */
export class RoundsMoveCallLine {
  static readonly USAGE =
    'Выгрузка: DB_DIR=<каталог> bun run scripts/rounds-move.ts export <файл>';

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): RoundsMoveArgs | undefined {
    const [mode, file, ...rest] = this.args;
    if (mode !== 'export' || !file || file.startsWith('-')) return undefined;
    return rest.length > 0 ? undefined : { mode, file };
  }
}
