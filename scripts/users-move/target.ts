import { DATA_FILES } from '@o-scl/assembly';
import { UsersMoveFile } from './file';
import type { MemberRow, UsersMoveIssue } from './users-move.types';

/**
 * Лежащий `members.json` против собранного. Сверка одна и та же до записи
 * («уже собрано» или чужой файл) и после неё.
 */
export class UsersMoveTarget {
  private constructor(readonly file: UsersMoveFile) {}

  static async read(dbDir: string): Promise<UsersMoveTarget> {
    return new UsersMoveTarget(
      await UsersMoveFile.read(dbDir, DATA_FILES.member),
    );
  }

  /** Почему файл не прочесть; нет — прочёлся. */
  get problem(): string | undefined {
    const { rows, problem } = this.file;
    const stranger = (rows ?? []).findIndex(
      (row) => !UsersMoveFile.isRecord(row),
    );
    return stranger < 0 ? problem : `индекс ${stranger} — это не запись`;
  }

  /** Чем записи файла отличаются от собранных; пусто — те же и в том же порядке. */
  compare(members: readonly MemberRow[]): UsersMoveIssue[] {
    const rows = this.file.rows ?? [];
    const wanted = new Map(members.map((member) => [member.uuid, member]));
    const found = new Map<string, number>();
    const extra: UsersMoveIssue[] = [];
    for (const [index, row] of rows.entries()) {
      const uuid = UsersMoveFile.uuidOf(row);
      if (uuid !== undefined && wanted.has(uuid) && !found.has(uuid)) {
        found.set(uuid, index);
      } else {
        extra.push({ at: this.file.at(row, index), problem: 'лишняя запись' });
      }
    }
    const changed = members.flatMap((member) => {
      const at = `${this.file.file}: ${member.uuid}`;
      const index = found.get(member.uuid);
      if (index === undefined) return [{ at, problem: 'записи нет' }];
      const fields = UsersMoveTarget.differing(member, rows[index]);
      return fields.length === 0
        ? []
        : [{ at, problem: `другие поля: ${fields.join(', ')}` }];
    });
    const issues = [...changed, ...extra];
    if (issues.length > 0) return issues;
    return [...found.keys()].every((uuid, i) => uuid === members[i]?.uuid)
      ? []
      : [
          {
            at: this.file.file,
            problem: `порядок записей не как в ${DATA_FILES.user}`,
          },
        ];
  }

  /** Имена полей с разными значениями; нет поля и `undefined` — одно. */
  private static differing(want: MemberRow, got: unknown): string[] {
    const fields = (row: unknown) =>
      new Map(
        Object.entries(row ?? {}).map(([name, value]) => [
          name,
          JSON.stringify(value),
        ]),
      );
    const [wanted, lying] = [fields(want), fields(got)];
    const names = new Set([...wanted.keys(), ...lying.keys()]);
    return [...names].filter((name) => wanted.get(name) !== lying.get(name));
  }
}
