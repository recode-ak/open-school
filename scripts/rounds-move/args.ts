import type { ReturnArgs, RoundsMoveArgs } from './rounds-move.types';

/** Разбор вызова `rounds-move`: незнакомое и неполное — отказ, не догадка. */
export class RoundsMoveCallLine {
  static readonly USAGE = [
    'Выгрузка: DB_DIR=<каталог> bun run scripts/rounds-move.ts export <файл>',
    'Сверка:   DB_DIR=<каталог> bun run scripts/rounds-move.ts check <файл> --polis <адрес>',
    'Отметка:  DB_DIR=<каталог> bun run scripts/rounds-move.ts mark <файл> --polis <адрес>',
    'Потери:   DB_DIR=<каталог> bun run scripts/rounds-move.ts plan --polis <адрес>',
    'Возврат:  DB_DIR=<каталог> bun run scripts/rounds-move.ts back --polis <адрес> --write [--finished <N>]',
    'Снять:    DB_DIR=<каталог> bun run scripts/rounds-move.ts unmark --polis <адрес>',
  ].join('\n');

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): RoundsMoveArgs | undefined {
    const [mode, file, ...rest] = this.args;
    if (mode === 'plan' || mode === 'unmark' || mode === 'back') {
      return RoundsMoveCallLine.return(mode, this.args.slice(1));
    }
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

  private static return(
    mode: ReturnArgs['mode'],
    [flag, polisUrl, ...rest]: readonly string[],
  ): ReturnArgs | undefined {
    if (flag !== '--polis' || !RoundsMoveCallLine.isAddress(polisUrl)) {
      return undefined;
    }
    if (mode !== 'back') {
      return rest.length > 0 ? undefined : { mode, polisUrl };
    }
    const [write, name, count = '', ...extra] = rest;
    if (write !== '--write' || extra.length > 0) return undefined;
    if (name === undefined) return { mode, polisUrl };
    return name === '--finished' && /^\d+$/.test(count)
      ? { mode, polisUrl, finished: Number(count) }
      : undefined;
  }

  private static isAddress(text: string | undefined): text is string {
    return (
      text !== undefined && /^https?:\/\//.test(text) && URL.canParse(text)
    );
  }
}
