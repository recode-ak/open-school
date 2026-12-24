import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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
    /** Как назван: от каталога данных, чужой (снимок сервиса) — полным путём. */
    readonly file: string,
    /** Полный путь. */
    readonly path: string,
    readonly missing: boolean,
    readonly bytes?: Buffer,
    readonly rows?: readonly unknown[],
    readonly problem?: string,
  ) {}

  static async read(dbDir: string, file: string): Promise<UsersMoveFile> {
    const path = resolve(dbDir, file);
    let bytes: Buffer | undefined;
    const unread = (problem: string, missing = false) =>
      new UsersMoveFile(file, path, missing, bytes, undefined, problem);
    try {
      bytes = await readFile(path);
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      return MISSING.has(code)
        ? unread('нет файла', true)
        : unread(`не открыть: ${code}`);
    }
    let rows: unknown;
    try {
      rows = JSON.parse(bytes.toString('utf8'));
    } catch {
      return unread('не JSON');
    }
    return Array.isArray(rows)
      ? new UsersMoveFile(file, path, false, bytes, rows)
      : unread('не список записей');
  }

  /** Какие из файлов уже не те, что были прочитаны, — по байтам. */
  static async changed(
    dbDir: string,
    files: readonly UsersMoveFile[],
  ): Promise<string[]> {
    const now = await Promise.all(
      files.map(({ file }) => UsersMoveFile.read(dbDir, file)),
    );
    return files
      .filter((file, i) => !now[i]?.sameAs(file))
      .map(({ file }) => file);
  }

  /** Имена полей с разными значениями; нет поля и `undefined` — одно. */
  static differing(one: unknown, other: unknown): string[] {
    const fields = (row: unknown) =>
      new Map(
        Object.entries(row ?? {}).map(([name, value]) => [
          name,
          JSON.stringify(value),
        ]),
      );
    const [left, right] = [fields(one), fields(other)];
    const names = new Set([...left.keys(), ...right.keys()]);
    return [...names].filter((name) => left.get(name) !== right.get(name));
  }

  /** Байт в байт тот же, что `other`. */
  private sameAs(other: UsersMoveFile): boolean {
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
