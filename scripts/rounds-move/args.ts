import type { RoundsMoveArgs } from './rounds-move.types';

/** Разбор вызова `rounds-move`: незнакомое и неполное — отказ, не догадка. */
export class RoundsMoveCallLine {
  static readonly USAGE = [
    'Выгрузка: DB_DIR=<каталог> bun run scripts/rounds-move.ts export <файл>',
    'Сверка:   DB_DIR=<каталог> bun run scripts/rounds-move.ts check <файл> --polis <адрес>',
    'Отметка:  DB_DIR=<каталог> bun run scripts/rounds-move.ts mark <файл> --polis <адрес>',
  ].join('\n');

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): RoundsMoveArgs | undefined {
    const [mode, file, ...rest] = this.args;
    if (!file || file.startsWith('-')) return undefined;
    if (mode === 'export') {
      return rest.length > 0 ? undefined : { mode, file };
    }
    if (mode !== 'check' && mode !== 'mark') return undefined;
    const [flag, polisUrl, ...extra] = rest;
    if (flag !== '--polis' || extra.length > 0) return undefined;
    return RoundsMoveCallLine.isAddress(polisUrl)
      ? { mode, file, polisUrl }
      : undefined;
  }

  private static isAddress(text: string | undefined): text is string {
    return (
      text !== undefined && /^https?:\/\//.test(text) && URL.canParse(text)
    );
  }
}
