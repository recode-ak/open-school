import { link, rm, writeFile } from 'node:fs/promises';

type Content = Parameters<typeof writeFile>[1];

/**
 * Файл с людьми и их словами: виден только хозяину и либо записан целиком, либо
 * его нет. Пишется рядом, в `<путь>.part`, и получает имя, когда готов. Готовый
 * файл не перезаписывается: `link` на занятое имя — `EEXIST`.
 *
 * @see ./private-file.test.ts
 */
export class PrivateFile {
  private readonly part: string;

  constructor(private readonly path: string) {
    this.part = `${path}.part`;
  }

  async write(content: Content): Promise<void> {
    // Запуск убили посреди записи — слова людей остались бы лежать рядом
    await rm(this.part, { force: true });
    try {
      await writeFile(this.part, content, { flag: 'wx', mode: 0o600 });
      await link(this.part, this.path);
    } finally {
      await rm(this.part, { force: true });
    }
  }
}
