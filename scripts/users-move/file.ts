import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BaseEntityFields } from 'dmg-core';
import * as v from 'valibot';

/** Файлов нет и там, где на месте их каталога лежит файл. */
const MISSING: ReadonlySet<unknown> = new Set(['ENOENT', 'ENOTDIR']);

/**
 * Файл записей каталога данных, как он лежит: байты и сырые записи. Не прочёлся —
 * `rows` нет, причина в `problem`; сообщения разбора цитируют содержимое, поэтому
 * наружу не идут.
 */
export class UsersMoveFile {
  private constructor(
    /** Путь относительно каталога данных. */
    readonly file: string,
    readonly missing: boolean,
    readonly bytes?: Buffer,
    readonly rows?: readonly unknown[],
    readonly problem?: string,
  ) {}

  static async read(dbDir: string, file: string): Promise<UsersMoveFile> {
    let bytes: Buffer;
    try {
      bytes = await readFile(join(dbDir, file));
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      return MISSING.has(code)
        ? new UsersMoveFile(file, true, undefined, undefined, 'нет файла')
        : new UsersMoveFile(
            file,
            false,
            undefined,
            undefined,
            `не открыть: ${code}`,
          );
    }
    const unread = (problem: string) =>
      new UsersMoveFile(file, false, bytes, undefined, problem);
    let rows: unknown;
    try {
      rows = JSON.parse(bytes.toString('utf8'));
    } catch {
      return unread('не JSON');
    }
    return Array.isArray(rows)
      ? new UsersMoveFile(file, false, bytes, rows)
      : unread('не список записей');
  }

  /** Байт в байт тот же, что `other`. */
  sameAs(other: UsersMoveFile): boolean {
    return (
      this.bytes !== undefined &&
      other.bytes !== undefined &&
      this.bytes.equals(other.bytes)
    );
  }

  /** Место записи: uuid, а негодный uuid — тоже значение, тогда индекс. */
  at(row: unknown, index: number): string {
    const uuid = UsersMoveFile.uuidOf(row);
    return `${this.file}: ${uuid ?? `индекс ${index}`}`;
  }

  /** uuid записи; негодного нет. */
  static uuidOf(row: unknown): string | undefined {
    if (!UsersMoveFile.isRecord(row)) return undefined;
    return v.is(BaseEntityFields.uuid, row.uuid) ? row.uuid : undefined;
  }

  static isRecord(row: unknown): row is Readonly<Record<string, unknown>> {
    return typeof row === 'object' && row !== null && !Array.isArray(row);
  }
}
