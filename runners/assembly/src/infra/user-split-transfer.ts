import type { SplitRow } from './user-split.types';

/**
 * Перенос записей между прежним видом (`roles` и личка — у человека) и новым
 * (`admin` — у человека, автор и личка — у участника). Чистый: записи — сырые,
 * уже проверенные `UserSplitBlockers`; прочие поля переходят как лежат. Сверяет
 * результат не он, а `UserSplitCheck`, своим чтением.
 */
export class UserSplitTransfer {
  private constructor() {}

  static forward(users: readonly SplitRow[]): {
    readonly users: readonly SplitRow[];
    readonly members: readonly SplitRow[];
  } {
    return {
      users: users.map(UserSplitTransfer.person),
      members: users
        .map(UserSplitTransfer.member)
        .filter((row) => row !== undefined),
    };
  }

  /** Участник без человека не переносится: его некуда записать. */
  static back(
    users: readonly SplitRow[],
    members: readonly SplitRow[],
  ): readonly SplitRow[] {
    const byUuid = new Map(members.map((row) => [row.uuid, row]));
    return users.map(({ admin, ...rest }) => {
      const member = byUuid.get(rest.uuid);
      const roles = [
        ...(admin === true ? ['ADMIN'] : []),
        ...(UserSplitTransfer.has(member, 'AUTHOR') ? ['AUTHOR'] : []),
      ];
      return {
        ...rest,
        roles: roles.length > 0 ? roles : ['GUEST'],
        ...UserSplitTransfer.channelOf(member),
      };
    });
  }

  /** Человек нового вида; не администратор — без ключа: `false` схема не читает. */
  static person(row: SplitRow): SplitRow {
    const { roles, directChannel, ...rest } = row;
    return UserSplitTransfer.has(row, 'ADMIN')
      ? { ...rest, admin: true }
      : rest;
  }

  /** Участник — только у автора и у человека с известной личкой. */
  static member(row: SplitRow): SplitRow | undefined {
    const author = UserSplitTransfer.has(row, 'AUTHOR');
    if (!author && row.directChannel === undefined) return undefined;
    return {
      uuid: row.uuid,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt ?? row.createdAt,
      version: 0,
      roles: author ? ['AUTHOR'] : [],
      ...UserSplitTransfer.channelOf(row),
    };
  }

  private static has(row: SplitRow | undefined, role: string): boolean {
    return Array.isArray(row?.roles) && row.roles.includes(role);
  }

  private static channelOf(row: SplitRow | undefined): SplitRow {
    return row?.directChannel === undefined
      ? {}
      : { directChannel: row.directChannel };
  }
}
