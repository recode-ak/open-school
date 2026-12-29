import { parseArgs } from 'node:util';

/** Команда → её ключи и нужны ли ей слова: имя сервиса, шаги. */
const COMMANDS = {
  full: { keys: ['polis', 'users', 'cache', 'break'], hasWords: false },
  live: { keys: ['polis', 'users', 'cache', 'env'], hasWords: false },
  walk: { keys: ['polis', 'users', 'cache'], hasWords: true },
  restart: { keys: [], hasWords: true },
} as const satisfies Record<
  string,
  { keys: readonly string[]; hasWords: boolean }
>;

type CommandName = keyof typeof COMMANDS;
type Key = (typeof COMMANDS)[CommandName]['keys'][number];

/** Строка запуска не разобрана. */
class Refusal extends Error {}

/**
 * Строка запуска полного мира. Чужой ключ, пустое значение, лишнее слово —
 * отказ: иначе опечатка проверила бы не ту версию и вышла зелёной.
 */
export class CommandLine {
  static readonly Refusal = Refusal;

  private constructor(
    readonly name: CommandName,
    readonly words: readonly string[],
    private readonly values: Readonly<Record<string, string | undefined>>,
  ) {}

  static parse([name = '', ...args]: readonly string[]): CommandLine {
    if (!CommandLine.isCommand(name)) {
      throw new Refusal(`Нет такой команды: «${name}»`);
    }
    const { keys, hasWords } = COMMANDS[name];
    const { values, positionals } = CommandLine.read(args, keys);
    for (const [key, value] of Object.entries(values)) {
      if (value === '') throw new Refusal(`--${key}: нет значения`);
    }
    if (hasWords !== positionals.length > 0) {
      throw new Refusal(
        hasWords
          ? `${name}: чего-то не хватает после команды`
          : `${name}: лишнее «${positionals.join(' ')}»`,
      );
    }
    const broken = values.break ?? 'bus';
    if (broken !== 'bus' && broken !== 'polis') {
      throw new Refusal('--break: сломать можно bus или polis');
    }
    return new CommandLine(name, positionals, values);
  }

  option(key: Key): string | undefined {
    return this.values[key];
  }

  private static read(args: readonly string[], keys: readonly string[]) {
    const options = Object.fromEntries(
      keys.map((key) => [key, { type: 'string' as const }]),
    );
    try {
      return parseArgs({
        args: [...args],
        options,
        strict: true,
        allowPositionals: true,
      });
    } catch (error) {
      throw new Refusal(error instanceof Error ? error.message : String(error));
    }
  }

  private static isCommand(name: string): name is CommandName {
    return Object.hasOwn(COMMANDS, name);
  }
}
