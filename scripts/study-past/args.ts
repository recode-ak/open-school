import type { StudyPastArgs, StudyPastMode } from './study-past.types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MODES: readonly StudyPastMode[] = ['plan', 'write', 'check', 'sync'];
const NAMED = ['--polis', '--school', '--file'];

/** Разбор вызова `study-past`: незнакомое и неполное — отказ, не догадка. */
export class StudyPastCallLine {
  static readonly USAGE = [
    'План:    bun run scripts/study-past.ts plan  --polis <адрес> --school <uuid полиса школы> --file <файл>',
    'Запись:  bun run scripts/study-past.ts write --polis <адрес> --school <uuid> --file <файл> [--write]',
    'Проверка: bun run scripts/study-past.ts check --polis <адрес> --school <uuid> --file <файл> [--write]',
    'Сверка:  bun run scripts/study-past.ts sync  --polis <адрес> --school <uuid> --file <файл> --write',
  ].join('\n');

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): StudyPastArgs | undefined {
    const [first, ...others] = this.args;
    const mode = MODES.find((it) => it === first);
    const write = others.at(-1) === '--write';
    const named = StudyPastCallLine.named(write ? others.slice(0, -1) : others);
    if (mode === undefined || named === undefined) return undefined;
    // План не пишет никуда, а сверка отчёта не умеет: иное — скорее, описка
    if (mode === 'plan' && write) return undefined;
    if (mode === 'sync' && !write) return undefined;
    const polisUrl = named.get('--polis');
    const schoolPolisId = named.get('--school');
    const file = named.get('--file');
    if (!polisUrl || !file || !schoolPolisId) return undefined;
    if (!UUID.test(schoolPolisId)) return undefined;
    return { mode, polisUrl, schoolPolisId, file, write };
  }

  private static named(
    args: readonly string[],
  ): ReadonlyMap<string, string> | undefined {
    const named = new Map<string, string>();
    for (let i = 0; i < args.length; i += 2) {
      const [key = '', value] = args.slice(i, i + 2);
      if (!NAMED.includes(key) || !value || value.startsWith('--')) {
        return undefined;
      }
      if (named.has(key)) return undefined;
      named.set(key, value);
    }
    return named;
  }
}
