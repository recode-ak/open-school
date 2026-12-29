import type { TasksMoveArgs, TasksMoveMode } from './tasks-move.types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MODES: readonly TasksMoveMode[] = ['plan', 'write', 'check', 'back'];
const NAMED = ['--polis', '--school', '--file'];

/** Разбор вызова `tasks-move`: незнакомое и неполное — отказ, не догадка. */
export class TasksMoveCallLine {
  static readonly USAGE = [
    'План:     bun run scripts/tasks-move.ts plan  --polis <адрес> --school <uuid полиса школы> --file <файл>',
    'Запись:   bun run scripts/tasks-move.ts write --polis <адрес> --school <uuid> --file <файл> [--write]',
    'Проверка: bun run scripts/tasks-move.ts check --polis <адрес> --school <uuid> --file <файл> [--write]',
    'Назад:    bun run scripts/tasks-move.ts back  --polis <адрес> --school <uuid> [--write]',
  ].join('\n');

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): TasksMoveArgs | undefined {
    const [first, ...others] = this.args;
    const mode = MODES.find((it) => it === first);
    const named = new Map(TasksMoveCallLine.pairs(others));
    const write = others.includes('--write');
    // Повтор и обрывок пары длину не сохраняют: такой вызов — описка
    if (named.size * 2 + (write ? 1 : 0) !== others.length) return undefined;
    // План не пишет никуда: `--write` при нём — скорее, описка
    if (mode === undefined || (mode === 'plan' && write)) return undefined;
    const polisUrl = named.get('--polis');
    const schoolPolisId = named.get('--school');
    const file = named.get('--file') ?? '';
    if ((mode === 'back') === (file !== '')) return undefined;
    if (!polisUrl || !schoolPolisId || !UUID.test(schoolPolisId)) {
      return undefined;
    }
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
