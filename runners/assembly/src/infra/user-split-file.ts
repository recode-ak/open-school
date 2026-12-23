import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SplitIssue, SplitRow } from './user-split.types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Файл записей, прочитанный для переноса: текст, как лежит, и сырые записи.
 * Схемой не разбирается: разбор обрезал бы края строк и дописал даты, и перенос
 * изменил бы то, чего не касается. Не прочёлся — `rows` нет, причина в `issues`.
 */
export class UserSplitFile {
  private constructor(
    readonly file: string,
    /** Нет — файла нет или его не открыть. */
    readonly text: string | undefined,
    readonly rows: readonly SplitRow[] | undefined,
    readonly issues: readonly SplitIssue[],
  ) {}

  static async read(dbDir: string, file: string): Promise<UserSplitFile> {
    let text: string;
    try {
      text = await readFile(join(dbDir, file), 'utf8');
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      return UserSplitFile.unread(
        file,
        undefined,
        code === 'ENOENT' ? 'нет файла' : `не читается: ${code}`,
      );
    }
    return UserSplitFile.parse(file, text);
  }

  /** Файл с прошлого чтения не изменился — байт в байт; не было — и сейчас нет. */
  sameAs(other: UserSplitFile): boolean {
    return this.text === other.text;
  }

  /** Как назвать запись: uuid, а негодный uuid — тоже значение, тогда индекс. */
  static nameOf(row: SplitRow, index: number): string {
    return typeof row.uuid === 'string' && UUID.test(row.uuid)
      ? row.uuid
      : `индекс ${index}`;
  }

  private static parse(file: string, text: string): UserSplitFile {
    let rows: unknown;
    try {
      rows = JSON.parse(text);
    } catch {
      // Сообщение разбора цитирует содержимое файла — наружу не идёт.
      return UserSplitFile.unread(file, text, 'не читается: не JSON');
    }
    if (!Array.isArray(rows)) {
      return UserSplitFile.unread(file, text, 'не читается: не список записей');
    }
    const stranger = rows.findIndex((row) => !UserSplitFile.isRow(row));
    if (stranger >= 0) {
      return new UserSplitFile(file, text, undefined, [
        { file, record: `индекс ${stranger}`, problem: 'это не запись' },
      ]);
    }
    return new UserSplitFile(
      file,
      text,
      rows,
      UserSplitFile.repeats(file, rows),
    );
  }

  private static unread(
    file: string,
    text: string | undefined,
    problem: string,
  ): UserSplitFile {
    return new UserSplitFile(file, text, undefined, [{ file, problem }]);
  }

  private static isRow(row: unknown): row is SplitRow {
    return typeof row === 'object' && row !== null && !Array.isArray(row);
  }

  /**
   * Повторы uuid: по нему сходятся люди и участники, а схема видит одну запись.
   * Годен ли сам uuid, решает она.
   */
  private static repeats(
    file: string,
    rows: readonly SplitRow[],
  ): SplitIssue[] {
    const seen = new Set<unknown>();
    return rows.flatMap((row, index) => {
      const repeated = row.uuid !== undefined && seen.has(row.uuid);
      seen.add(row.uuid);
      if (!repeated) return [];
      const record = UserSplitFile.nameOf(row, index);
      return [{ file, record, field: 'uuid', problem: 'uuid повторяется' }];
    });
  }
}
