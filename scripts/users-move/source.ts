import { DATA_FILES, OldUserRecord, USERS_COPY_FILE } from '@o-scl/assembly';
import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { UserView } from '@o-scl/domain/user/contract';
import { BaseEntityFields } from 'dmg-core';
import * as v from 'valibot';
import { UsersMoveFile } from './file';
import { UsersMoveRows } from './rows';
import type { MemberRow, PriorUser } from './users-move.types';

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

const [MemberDef] = MemberModuleDef.aggregates;

/** Строка копии людей — `{ user, at }`: так её пишет подключение `open-users`. */
const userOf = (row: unknown): unknown =>
  UsersMoveFile.isRecord(row) ? row.user : undefined;

/** Файлы, из которых собирают команды: каждый — своей схемой. */
export class UsersMoveSource {
  constructor(private readonly dbDir: string) {}

  /** Прежние люди: до границы переезда. */
  users(): Promise<UsersMoveRows<PriorUser>> {
    return UsersMoveRows.read(this.dbDir, DATA_FILES.user, PriorUserSchema);
  }

  /** Они же после границы, под новым именем. */
  movedUsers(): Promise<UsersMoveRows<PriorUser>> {
    const file = OldUserRecord.MOVED_FILE;
    return UsersMoveRows.read(this.dbDir, file, PriorUserSchema);
  }

  members(): Promise<UsersMoveRows<MemberRow>> {
    return UsersMoveRows.read(this.dbDir, DATA_FILES.member, MemberDef.state);
  }

  /** Люди сервиса, как их помнит школа. */
  copy(file: string = USERS_COPY_FILE): Promise<UsersMoveRows<UserView>> {
    return UsersMoveRows.read(this.dbDir, file, UserView, userOf);
  }

  /** Все люди сервиса: файл из его снимка, полным путём. */
  snapshot(path: string): Promise<UsersMoveRows<UserView>> {
    return UsersMoveRows.read(this.dbDir, path, UserView);
  }
}
