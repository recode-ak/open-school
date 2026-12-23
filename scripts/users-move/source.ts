import { DATA_FILES } from '@o-scl/assembly';
import { BaseEntityFields } from 'dmg-core';
import * as v from 'valibot';
import { UsersMoveFile } from './file';
import type { PriorUser, UsersMoveIssue } from './users-move.types';

/**
 * Прежняя запись: только поля, которые берёт сборка. Имя, ник и пояс проверит
 * приём сервиса людей. `updatedAt` может не быть: старые записи его не хранят.
 */
const PriorUserSchema = v.object({
  uuid: BaseEntityFields.uuid,
  telegramId: v.pipe(v.number(), v.integer(), v.minValue(1)),
  roles: v.pipe(
    v.array(v.picklist(['GUEST', 'SUBSCRIBER', 'MENTOR', 'AUTHOR', 'ADMIN'])),
    v.nonEmpty(),
  ),
  directChannel: v.optional(v.picklist(['open', 'blocked'])),
  createdAt: BaseEntityFields.createdAt,
  updatedAt: v.optional(BaseEntityFields.updatedAt),
});

/** Люди прежнего `users.json`: годные записи и всё, что в файле негодно. */
export class UsersMoveSource {
  private constructor(
    readonly file: UsersMoveFile,
    /** Годные записи в порядке файла. */
    readonly people: readonly PriorUser[],
    /** Пусто — годен весь файл. */
    readonly issues: readonly UsersMoveIssue[],
  ) {}

  static async read(dbDir: string): Promise<UsersMoveSource> {
    const file = await UsersMoveFile.read(dbDir, DATA_FILES.user);
    const { rows = [], problem = 'ни одной записи' } = file;
    if (rows.length === 0) {
      return new UsersMoveSource(file, [], [{ at: file.file, problem }]);
    }
    const people: PriorUser[] = [];
    const issues: UsersMoveIssue[] = [];
    for (const [index, row] of rows.entries()) {
      const parsed = v.safeParse(PriorUserSchema, row);
      if (parsed.success) people.push(parsed.output);
      else {
        issues.push({
          at: file.at(row, index),
          problem: UsersMoveSource.problemOf(row, parsed.issues),
        });
      }
    }
    return new UsersMoveSource(file, people, [
      ...issues,
      ...UsersMoveSource.repeats(file, rows),
    ]);
  }

  /** Есть ли запись с этим uuid, пусть и негодная. */
  has(uuid: string): boolean {
    return (this.file.rows ?? []).some(
      (row) => UsersMoveFile.uuidOf(row)?.toLowerCase() === uuid,
    );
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
    rows: readonly unknown[],
  ): UsersMoveIssue[] {
    const byUuid = Map.groupBy(rows.keys(), (index) =>
      UsersMoveFile.uuidOf(rows[index])?.toLowerCase(),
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
