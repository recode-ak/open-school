import type { StudyPastArgs, StudyPastMode } from './study-past.types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MODES: readonly StudyPastMode[] = [
  'mark',
  'plan',
  'write',
  'check',
  'sync',
];
const NAMED = ['--polis', '--school', '--file'];

/** Разбор вызова `study-past`: незнакомое и неполное — отказ, не догадка. */
export class StudyPastCallLine {
  static readonly USAGE = [
    'Метка:   bun run scripts/study-past.ts mark  --polis <адрес> --school <uuid полиса школы> --file <файл> [--write]',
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
    const named = new Map(StudyPastCallLine.pairs(others));
    const write = others.includes('--write');
    // Повтор и обрывок пары длину не сохраняют: такой вызов — описка
    const said = named.size * 2 + (write ? 1 : 0);
    if (said !== others.length) return undefined;
    if (mode === undefined) return undefined;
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

  /** Пары «флаг — значение»; что в пару не сложилось, пропускает. */
  private static pairs(
    args: readonly string[],
  ): readonly (readonly [string, string])[] {
    return args.flatMap((key, i) => {
      const value = args[i + 1];
      if (!NAMED.includes(key) || !value || value.startsWith('--')) return [];
      return [[key, value] as const];
    });
  }
}
