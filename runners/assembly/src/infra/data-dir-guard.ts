import { resolve } from 'node:path';
import { DATA_FILES } from '../data-layout';
import { DataDirAudit } from './data-dir-audit';

/**
 * Готов ли каталог данных `DB_DIR` к работе: вход, который пишет в данные или
 * пишет по ним людям, зовёт `ensureReady` до первого обращения к каталогу.
 * Хранилище на пропавший файл людей отвечает «никого нет», и известных людей
 * бот завёл бы заново с новыми uuid. Только читает. Пустой каталог — отказ и вне
 * production: мир для разработки сеет `seed:fixtures`.
 */
export class DataDirGuard {
  private readonly audit: DataDirAudit;
  private readonly people: string;

  constructor(dbDir: string) {
    this.audit = new DataDirAudit(dbDir);
    this.people = resolve(dbDir, DATA_FILES.user);
  }

  /** Данные не готовы — исключение с причиной и путём к файлу, без данных людей. */
  async ensureReady(): Promise<void> {
    const problem = await this.peopleProblem();
    if (problem !== undefined) {
      throw new Error(`Каталог данных не готов: ${problem}`);
    }
  }

  private async peopleProblem(): Promise<string | undefined> {
    const { files, issues } = await this.audit.run(['user']);
    if (files.some((file) => file.missing)) {
      return `нет файла людей ${this.people}. Проверь DB_DIR; данные пропали — docs/guides/ops/backup.md, новая установка — README.md, «Установка»`;
    }
    const [first] = issues;
    if (first !== undefined) {
      // Сообщения аудита цитируют значения записи — в отказ идёт только место.
      const place =
        first.index === undefined
          ? 'это не JSON-список записей'
          : `записей с ошибкой — ${issues.length}, первая — индекс ${first.index} (${first.uuid ?? 'без uuid'})`;
      return `файл людей ${this.people} не читается: ${place}. Подробности — bun run data:audit с тем же DB_DIR`;
    }
    if (files.every((file) => file.records === 0)) {
      return `в файле людей ${this.people} нет ни одной записи. Данные пропали — docs/guides/ops/backup.md, новая установка — README.md, «Установка»`;
    }
    return undefined;
  }
}
