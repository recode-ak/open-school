import { JsonFile } from 'dmg-core/app';
import { UsersMoveFile } from './file';
import type { UsersMoveIssue } from './users-move.types';

type Row = { readonly uuid: string };

/**
 * Файл, который собирает команда: пишется, только если его нет. Лежащий сверяется
 * с собранным одинаково до записи («уже собрано» или чужой файл) и после неё.
 */
export class UsersMoveTarget {
  private constructor(
    private readonly dbDir: string,
    readonly file: UsersMoveFile,
    /** Файл, порядок записей которого повторён. */
    private readonly like: string,
  ) {}

  static async read(
    dbDir: string,
    file: string,
    like: string,
  ): Promise<UsersMoveTarget> {
    return new UsersMoveTarget(
      dbDir,
      await UsersMoveFile.read(dbDir, file),
      like,
    );
  }

  /** Помехи лежащего файла; сравнить не с чем — только нечитаемый. */
  lying(rows: readonly Row[] | undefined): UsersMoveIssue[] {
    if (this.file.missing) return [];
    const { problem } = this;
    if (problem !== undefined) {
      return [
        {
          at: this.file.file,
          problem: `уже лежит и не читается: ${problem}`,
        },
      ];
    }
    return rows === undefined ? [] : this.compare(rows);
  }

  /**
   * Пишет собранное, если `sources` всё ещё те, что видел предпросмотр, а файла
   * нет. Иначе не пишет и отдаёт файл, который за это время изменился.
   */
  async write(
    sources: readonly UsersMoveFile[],
    rows: readonly Row[],
  ): Promise<string | undefined> {
    const changed = await UsersMoveFile.changed(this.dbDir, sources);
    if (changed.length > 0) return changed[0];
    const now = await UsersMoveFile.read(this.dbDir, this.file.file);
    if (!now.missing) return now.file;
    await new JsonFile(now.path).write(rows);
    return undefined;
  }

  /** Записанное — с диска: то ли и прежние ли исходные файлы. */
  async verify(
    sources: readonly UsersMoveFile[],
    rows: readonly Row[],
  ): Promise<UsersMoveIssue[]> {
    const { dbDir, file, like } = this;
    const now = await UsersMoveTarget.read(dbDir, file.file, like);
    const { problem } = now;
    return [
      ...(problem === undefined
        ? now.compare(rows)
        : [{ at: file.file, problem }]),
      ...(await UsersMoveFile.changed(dbDir, sources)).map((at) => ({
        at,
        problem: 'изменился во время записи',
      })),
    ];
  }

  /** Почему файл не прочесть; нет — прочёлся. */
  private get problem(): string | undefined {
    const { rows, problem } = this.file;
    const stranger = (rows ?? []).findIndex(
      (row) => !UsersMoveFile.isRecord(row),
    );
    return stranger < 0 ? problem : `индекс ${stranger} — это не запись`;
  }

  /** Чем записи файла отличаются от собранных; пусто — те же и в том же порядке. */
  private compare(wanted: readonly Row[]): UsersMoveIssue[] {
    const rows = this.file.rows ?? [];
    const uuids = new Set(wanted.map(({ uuid }) => uuid));
    const found = new Map<string, number>();
    const extra: UsersMoveIssue[] = [];
    for (const [index, row] of rows.entries()) {
      const uuid = UsersMoveFile.uuidOf(row);
      if (uuid !== undefined && uuids.has(uuid) && !found.has(uuid)) {
        found.set(uuid, index);
      } else {
        extra.push({ at: this.file.at(row, index), problem: 'лишняя запись' });
      }
    }
    const changed = wanted.flatMap((row) => {
      const at = `${this.file.file}: ${row.uuid}`;
      const index = found.get(row.uuid);
      if (index === undefined) return [{ at, problem: 'записи нет' }];
      const fields = UsersMoveFile.differing(row, rows[index]);
      return fields.length === 0
        ? []
        : [{ at, problem: `другие поля: ${fields.join(', ')}` }];
    });
    const issues = [...changed, ...extra];
    if (issues.length > 0) return issues;
    return [...found.keys()].every((uuid, i) => uuid === wanted[i]?.uuid)
      ? []
      : [
          {
            at: this.file.file,
            problem: `порядок записей не как в ${this.like}`,
          },
        ];
  }
}
