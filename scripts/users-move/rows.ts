import * as v from 'valibot';
import { UsersMoveFile } from './file';
import type { UsersMoveIssue } from './users-move.types';

/**
 * Какой uuid примет сервис людей: с версией и вариантом, как в `valibot` 1.6.0,
 * на котором он собран. У школы `valibot` прежний, и негодный ей годен. Сервис
 * отвергает из-за него весь список, а приём — и запись, и её пропуск.
 */
const SERVICE_UUID =
  /^(?:[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}|0{8}-0{4}-0{4}-0{4}-0{12}|f{8}-f{4}-f{4}-f{4}-f{12})$/i;

/** Записи файла, разобранные схемой: годные и всё, что в файле негодно. */
export class UsersMoveRows<T extends { readonly uuid: string }> {
  private constructor(
    readonly file: UsersMoveFile,
    /** Годные записи в порядке файла; помех нет — все. */
    readonly rows: readonly T[],
    /** Пусто — годен весь файл. */
    readonly issues: readonly UsersMoveIssue[],
    /** Записи о человеке, как лежат, и негодные. */
    private readonly raw: readonly unknown[],
  ) {}

  /** `personOf` — где в строке файла запись о человеке. */
  static async read<T extends { readonly uuid: string }>(
    dbDir: string,
    path: string,
    schema: v.GenericSchema<unknown, T>,
    personOf: (row: unknown) => unknown = (row) => row,
  ): Promise<UsersMoveRows<T>> {
    const file = await UsersMoveFile.read(dbDir, path);
    const { problem = 'ни одной записи' } = file;
    const raw = (file.rows ?? []).map(personOf);
    if (raw.length === 0) {
      return new UsersMoveRows<T>(file, [], [{ at: path, problem }], raw);
    }
    const rows: T[] = [];
    const issues: UsersMoveIssue[] = [];
    for (const [index, row] of raw.entries()) {
      const parsed = v.safeParse(schema, row);
      if (parsed.success) rows.push(parsed.output);
      else {
        issues.push({
          at: file.at(row, index),
          problem: UsersMoveRows.problemOf(row, parsed.issues),
        });
      }
    }
    issues.push(...UsersMoveRows.repeats(file, raw));
    return new UsersMoveRows(file, rows, issues, raw);
  }

  /** Есть ли запись с этим uuid (строчными), пусть и негодная. */
  has(uuid: string): boolean {
    return this.raw.some(
      (row) => UsersMoveFile.uuidOf(row)?.toLowerCase() === uuid,
    );
  }

  /** Записи, чей uuid сервис людей не примет. */
  refused(): UsersMoveIssue[] {
    return this.rows
      .filter(({ uuid }) => !SERVICE_UUID.test(uuid))
      .map(({ uuid }) => ({
        at: `${this.file.file}: ${uuid}`,
        problem:
          'uuid без версии или варианта: сервис людей его не примет, и пропуск (--skip) с ним тоже',
      }));
  }

  /** Имена негодных полей; сообщение схемы цитирует значение — наружу не идёт. */
  private static problemOf(
    row: unknown,
    issues: readonly v.BaseIssue<unknown>[],
  ): string {
    if (!UsersMoveFile.isRecord(row)) return 'это не запись';
    const fields = new Set(issues.map(({ path }) => String(path?.[0]?.key)));
    return `не по схеме: ${[...fields].join(', ')}`;
  }

  private static repeats(
    file: UsersMoveFile,
    raw: readonly unknown[],
  ): UsersMoveIssue[] {
    const byUuid = Map.groupBy(raw.keys(), (index) =>
      UsersMoveFile.uuidOf(raw[index])?.toLowerCase(),
    );
    return [...byUuid].flatMap(([uuid, indexes]) =>
      uuid === undefined || indexes.length === 1
        ? []
        : [
            {
              at: `${file.file}: ${uuid}`,
              problem: `uuid у нескольких записей: индексы ${indexes.join(', ')}`,
            },
          ],
    );
  }
}
