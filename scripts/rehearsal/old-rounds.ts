import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OLD_ROUND_FILES } from '@o-scl/assembly';

/** Прежние файлы отзывов и анкет: возврат держится на том, что их не пишет никто. */
export class OldRounds {
  private readonly before: ReadonlyMap<string, string>;

  /** Создан до запуска бота. */
  constructor(private readonly dbDir: string) {
    this.before = this.read();
  }

  /** Какие с тех пор изменились, появились или пропали. */
  changed(): readonly string[] {
    const after = this.read();
    return [...after]
      .filter(([file, sum]) => this.before.get(file) !== sum)
      .map(([file]) => file);
  }

  /** Файла нет — пустая сумма. */
  private read(): ReadonlyMap<string, string> {
    return new Map(
      Object.values(OLD_ROUND_FILES).map((file) => {
        const path = join(this.dbDir, file);
        const sum = existsSync(path)
          ? Bun.SHA256.hash(readFileSync(path), 'hex')
          : '';
        return [file, sum];
      }),
    );
  }
}
