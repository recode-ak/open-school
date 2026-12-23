import { OldUserRecord } from '@o-scl/be-user';
import type { SplitRow } from './user-split.types';

/**
 * Права, личка и прочие поля человека — по записи любого вида: прежней хватает
 * её самой, новой нужна запись участника. Общий взгляд предпросмотра и сверки;
 * перенос (`UserSplitTransfer`) им не пользуется — иначе ошибка чтения прав
 * повторилась бы в сверке и прошла.
 */
export class UserSplitPerson {
  private constructor(
    readonly uuid: unknown,
    readonly moderator: boolean,
    readonly author: boolean,
    readonly directChannel: unknown,
    /** Поля, которых перенос не касается, — в порядке записи. */
    readonly rest: SplitRow,
  ) {}

  static of(row: SplitRow, member: SplitRow | undefined): UserSplitPerson {
    const { roles, directChannel, ...rest } = row;
    const old = OldUserRecord.is(row);
    const source = old ? row : member;
    const held = Array.isArray(source?.roles) ? source.roles : [];
    return new UserSplitPerson(
      row.uuid,
      held.includes(old ? 'ADMIN' : 'MODERATOR'),
      held.includes('AUTHOR'),
      source?.directChannel,
      rest,
    );
  }

  /** Все люди файла; участник находится по uuid. */
  static all(
    users: readonly SplitRow[],
    members: readonly SplitRow[],
  ): UserSplitPerson[] {
    const byUuid = new Map(members.map((row) => [row.uuid, row]));
    return users.map((row) => UserSplitPerson.of(row, byUuid.get(row.uuid)));
  }

  /** Есть что хранить у участника: роль или известная личка. */
  isMember(): boolean {
    return this.moderator || this.author || this.directChannel !== undefined;
  }
}
