import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { OperationRecord } from 'dmg-core/app';

/** Лог операций сборки (`<dbDir>/oplog/*.jsonl`) — чтение в тестах корня сборки. */
export class OplogFiles {
  private readonly dir: string;

  constructor(dbDir: string) {
    this.dir = join(dbDir, 'oplog');
  }

  /**
   * Сырые строки; каталога ещё нет — пусто. Приложение пишет лог во время
   * чтения: хвост без перевода строки — недописанная запись, её пропускаем.
   */
  async lines(): Promise<string[]> {
    const files = await readdir(this.dir).catch(() => [] as string[]);
    const texts = await Promise.all(
      files.map((file) => readFile(join(this.dir, file), 'utf8')),
    );
    return texts.flatMap((text) => text.split('\n').slice(0, -1));
  }

  async records(): Promise<OperationRecord[]> {
    return (await this.lines()).map((l) => JSON.parse(l) as OperationRecord);
  }
}
