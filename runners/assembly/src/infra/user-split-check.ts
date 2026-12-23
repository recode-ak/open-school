import { DATA_FILES } from '../data-layout';
import type { SplitDirection, SplitIssue, SplitRow } from './user-split.types';
import { UserSplitFile } from './user-split-file';
import type { UserSplitPerson } from './user-split-person';

/** Поля, которые перенос добавляет и убирает: место в записи у них не сверяется. */
const MOVED: ReadonlySet<string> = new Set(['roles', 'directChannel', 'admin']);

/**
 * Сверка записанного с людьми до переноса: состав и порядок записей и каждое
 * поле. Какими записи должны стать, выводит из прежних сама, без
 * `UserSplitTransfer`: ошибку переноса его же функция подтвердила бы.
 */
export class UserSplitCheck {
  private constructor() {}

  /** Что разошлось; пусто — сошлось. Обратно участников не пишут — не сверяются. */
  static compare(
    direction: SplitDirection,
    before: readonly UserSplitPerson[],
    users: readonly SplitRow[],
    members: readonly SplitRow[],
  ): SplitIssue[] {
    const forward = direction === 'forward';
    const people = before.map((was) => ({
      ...was.rest,
      ...(forward ? UserSplitCheck.newRights(was) : UserSplitCheck.old(was)),
    }));
    return [
      ...UserSplitCheck.table(DATA_FILES.user, people, users),
      ...UserSplitCheck.fieldOrder(DATA_FILES.user, people, users),
      ...(forward
        ? UserSplitCheck.table(
            DATA_FILES.member,
            before.filter((was) => was.isMember()).map(UserSplitCheck.member),
            members,
          )
        : []),
    ];
  }

  private static newRights(was: UserSplitPerson): SplitRow {
    return was.admin ? { admin: true } : {};
  }

  private static old(was: UserSplitPerson): SplitRow {
    const rights = [
      was.admin ? 'ADMIN' : undefined,
      was.author ? 'AUTHOR' : undefined,
    ].filter((role) => role !== undefined);
    return {
      roles: rights.length === 0 ? ['GUEST'] : rights,
      directChannel: was.directChannel,
    };
  }

  private static member(was: UserSplitPerson): SplitRow {
    const { uuid, createdAt, updatedAt = createdAt } = was.rest;
    return {
      uuid,
      createdAt,
      updatedAt,
      version: 0,
      roles: was.author ? ['AUTHOR'] : [],
      directChannel: was.directChannel,
    };
  }

  /** Записи файла против ожидаемых: состав, порядок, поля. */
  private static table(
    file: string,
    expected: readonly SplitRow[],
    actual: readonly SplitRow[],
  ): SplitIssue[] {
    const found = UserSplitCheck.byUuid(actual);
    const wanted = UserSplitCheck.byUuid(expected);
    const absent = (
      rows: readonly SplitRow[],
      among: ReadonlyMap<unknown, SplitRow>,
      problem: string,
    ): SplitIssue[] =>
      rows.flatMap((row, index) => {
        if (among.has(row.uuid)) return [];
        const record = UserSplitFile.nameOf(row, index);
        return [{ file, record, field: 'uuid', problem }];
      });
    const composition = [
      ...absent(expected, found, 'запись пропала'),
      ...absent(actual, wanted, 'лишняя запись'),
    ];
    const ordered =
      expected.length === actual.length &&
      expected.every(({ uuid }, index) => uuid === actual[index]?.uuid);
    if (composition.length === 0 && !ordered) {
      const problem = 'не как до переноса';
      composition.push({ file, field: 'порядок записей', problem });
    }
    return [
      ...composition,
      ...expected.flatMap((want, index) => {
        const got = found.get(want.uuid);
        if (got === undefined) return [];
        const record = UserSplitFile.nameOf(want, index);
        return UserSplitCheck.differing(want, got).map((field) => ({
          file,
          record,
          field,
          problem: 'не то, что до переноса',
        }));
      }),
    ];
  }

  /** Непереносимые поля стоят в записи в прежнем порядке. */
  private static fieldOrder(
    file: string,
    expected: readonly SplitRow[],
    actual: readonly SplitRow[],
  ): SplitIssue[] {
    const found = UserSplitCheck.byUuid(actual);
    const keys = (row: SplitRow) =>
      Object.keys(row).filter((key) => !MOVED.has(key));
    return expected.flatMap((want, index) => {
      const got = found.get(want.uuid);
      if (got === undefined || UserSplitCheck.differing(want, got).length > 0) {
        return [];
      }
      if (keys(want).join() === keys(got).join()) return [];
      const record = UserSplitFile.nameOf(want, index);
      const problem = 'не как до переноса';
      return [{ file, record, field: 'порядок полей', problem }];
    });
  }

  /** Имена полей с разными значениями; нет поля и `undefined` — одно. */
  private static differing(want: SplitRow, got: SplitRow): string[] {
    const names = new Set([...Object.keys(want), ...Object.keys(got)]);
    return [...names].filter(
      (name) => JSON.stringify(want[name]) !== JSON.stringify(got[name]),
    );
  }

  private static byUuid(
    rows: readonly SplitRow[],
  ): ReadonlyMap<unknown, SplitRow> {
    return new Map(rows.map((row) => [row.uuid, row]));
  }
}
