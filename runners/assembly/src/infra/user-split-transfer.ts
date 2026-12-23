import type { SplitRow } from './user-split.types';

/**
 * Перенос записей между прежним видом (`roles` и личка — у человека) и новым
 * (роли и личка — у участника; `ADMIN` там — `MODERATOR`). Чистый: записи — сырые,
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
    return users.map((row) => {
      const member = byUuid.get(row.uuid);
      const roles = [
        ...(UserSplitTransfer.has(member, 'MODERATOR') ? ['ADMIN'] : []),
        ...(UserSplitTransfer.has(member, 'AUTHOR') ? ['AUTHOR'] : []),
      ];
      return {
        ...row,
        roles: roles.length > 0 ? roles : ['GUEST'],
        ...UserSplitTransfer.channelOf(member),
      };
    });
  }

  /** Человек нового вида: ролей и лички в нём нет. */
  static person(row: SplitRow): SplitRow {
    const { roles, directChannel, ...rest } = row;
    return rest;
  }

  /** Участник — только у человека с ролью или с известной личкой. */
  static member(row: SplitRow): SplitRow | undefined {
    const roles = [
      ...(UserSplitTransfer.has(row, 'ADMIN') ? ['MODERATOR'] : []),
      ...(UserSplitTransfer.has(row, 'AUTHOR') ? ['AUTHOR'] : []),
    ];
    if (roles.length === 0 && row.directChannel === undefined) return undefined;
    return {
      uuid: row.uuid,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt ?? row.createdAt,
      version: 0,
      roles,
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
