/** Разобранный вызов скрипта. */
export type UsersMoveCall =
  | {
      readonly command: 'members';
      readonly skips: readonly string[];
      readonly write: boolean;
    }
  | { readonly command: 'copy'; readonly write: boolean }
  | {
      readonly command: 'back';
      /** Служебный бот — `BOT_ADMIN_UUID` прежней версии. */
      readonly bot: string;
      /** Файл людей из снимка сервиса; нет — люди из копии школы. */
      readonly snapshot?: string;
      readonly skips: readonly string[];
      readonly write: boolean;
    };

/** Флаги команд, у которых есть значение. */
const FLAGS: Readonly<Record<string, readonly string[]>> = {
  members: ['--skip'],
  copy: [],
  back: ['--bot', '--snapshot', '--skip'],
};

/** Вызов из терминала. Чего в форме нет, то отказ: опечатка не должна пройти молча. */
export class UsersMoveArgs {
  static readonly FORMS = [
    'DB_DIR=<каталог> bun run scripts/users-move.ts members [--skip <uuid>]… [--write]',
    'DB_DIR=<каталог> USERS_URL=<адрес> bun run scripts/users-move.ts copy [--write]',
    'DB_DIR=<каталог> bun run scripts/users-move.ts back --bot <uuid> [--snapshot <файл>] [--skip <uuid>]… [--write]',
  ] as const;

  private readonly values = new Map<string, string[]>();
  private write = false;

  private constructor() {}

  /** Вызов не по форме — `undefined`. */
  static parse([command = '', ...rest]: readonly string[]):
    | UsersMoveCall
    | undefined {
    const args = new UsersMoveArgs();
    const known = Object.hasOwn(FLAGS, command) ? FLAGS[command] : undefined;
    if (known === undefined || !args.take(rest, known)) return undefined;
    return args.callOf(command);
  }

  /** Разбирает флаги; чужой или без значения — `false`. */
  private take(rest: readonly string[], known: readonly string[]): boolean {
    const flags = [...rest];
    while (flags.length > 0) {
      const flag = flags.shift() ?? '';
      if (flag === '--write') {
        this.write = true;
        continue;
      }
      // Пустое значение — незаданная переменная: без пропуска переехал бы лишний.
      const value = flags.shift();
      if (!known.includes(flag) || !value || value.startsWith('--')) {
        return false;
      }
      this.values.set(flag, [...(this.values.get(flag) ?? []), value]);
    }
    return true;
  }

  private callOf(command: string): UsersMoveCall | undefined {
    const { write } = this;
    const skips = this.values.get('--skip') ?? [];
    if (command === 'members') return { command, skips, write };
    if (command === 'copy') return { command, write };
    const [bot, ...bots] = this.values.get('--bot') ?? [];
    const [snapshot, ...snapshots] = this.values.get('--snapshot') ?? [];
    if (bot === undefined || bots.length + snapshots.length > 0) {
      return undefined;
    }
    return {
      command: 'back',
      bot,
      ...(snapshot === undefined ? {} : { snapshot }),
      skips,
      write,
    };
  }
}
