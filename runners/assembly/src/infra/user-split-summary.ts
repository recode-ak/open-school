import { OldUserRecord } from '@o-scl/be-user';
import type { SplitRow, SplitSummary } from './user-split.types';
import { UserSplitFile } from './user-split-file';
import { UserSplitPerson } from './user-split-person';

/** Человек и как его назвать в выводе. */
type Named = { readonly name: string; readonly person: UserSplitPerson };

/**
 * Числа предпросмотра по сырым записям, в том числе с помехами: оператор видит
 * каталог целиком. Наружу — числа и uuid: имён, ников и номеров здесь нет.
 */
export class UserSplitSummary {
  private readonly named: readonly Named[];

  private constructor(
    private readonly users: readonly SplitRow[],
    private readonly members: readonly SplitRow[],
  ) {
    this.named = UserSplitPerson.all(users, members).map((person, index) => ({
      person,
      name: UserSplitFile.nameOf(person.rest, index),
    }));
  }

  /** `members` — лежащий файл; прежним людям он не ответ, их считают по ним самим. */
  static of(
    users: readonly SplitRow[],
    members: readonly SplitRow[],
  ): SplitSummary {
    return new UserSplitSummary(users, members).count();
  }

  private count(): SplitSummary {
    const old = OldUserRecord.count(this.users);
    const people = new Set(this.users.map(({ uuid }) => uuid));
    const channel = (value: string) =>
      this.named.filter(({ person }) => person.directChannel === value).length;
    const open = channel('open');
    const blocked = channel('blocked');
    const shared = this.shared();
    const apart = shared.filter(
      (twins) => new Set(twins.map(UserSplitSummary.rightsOf)).size > 1,
    );
    return {
      people: this.users.length,
      old,
      moderators: this.names(({ moderator }) => moderator),
      authors: this.names(({ author }) => author),
      channels: { open, blocked, unknown: this.named.length - open - blocked },
      members:
        old > 0
          ? this.names((person) => person.isMember()).length
          : this.members.length,
      orphans:
        old > 0
          ? []
          : this.members.flatMap((row, index) =>
              people.has(row.uuid) ? [] : [UserSplitFile.nameOf(row, index)],
            ),
      dropped: {
        GUEST: this.marked('GUEST', (roles) => roles.length > 1),
        SUBSCRIBER: this.marked('SUBSCRIBER'),
        MENTOR: this.marked('MENTOR'),
      },
      twins: shared.length,
      twinsApart: apart.map((twins) => twins.map(({ name }) => name)),
    };
  }

  private names(match: (person: UserSplitPerson) => boolean): string[] {
    return this.named
      .filter(({ person }) => match(person))
      .map(({ name }) => name);
  }

  /** У скольких записей стоит пометка. */
  private marked(
    role: string,
    also: (roles: readonly unknown[]) => boolean = () => true,
  ): number {
    return this.users.filter(
      ({ roles }) =>
        Array.isArray(roles) && roles.includes(role) && also(roles),
    ).length;
  }

  /** Люди одного номера Telegram, где их больше одного. */
  private shared(): Named[][] {
    const byNumber = Map.groupBy(
      this.named,
      ({ person }) => person.rest.telegramId,
    );
    return [...byNumber.values()].filter((twins) => twins.length > 1);
  }

  private static rightsOf(this: void, { person }: Named): string {
    return `${person.moderator} ${person.author}`;
  }
}
