import { UserAr, UserArDef, type UserState } from '@o-scl/domain/user';
import { MemoryRepo } from 'dmg-core/testing';
import type { UserFilter, UserRepo } from './user.repo';

/**
 * Фейк порта `UserRepo` для тестов UC: запись — память базы, `findByTelegramId`
 * и `findByIds` — `where` по ключам снимка, как у `UserJsonRepo` (сверяет
 * `RepoContract`, D-128); `findAll` — ответ задаёт тест присваиванием поля
 * (фильтры, сортировка и лимит — логика настоящего). Новую запись с занятым
 * telegramId принимает: сверка номера — у `UserJsonRepo`, её держит его тест.
 */
export class UserRepoFake
  extends MemoryRepo<UserAr, UserState>
  implements UserRepo
{
  constructor() {
    super(UserArDef, UserAr.restore);
  }

  findById = async (uuid: string) => this.restored(uuid);
  findByTelegramId = async (telegramId: number) =>
    this.where((s) => s.telegramId === telegramId)[0];
  findByIds = async (uuids: string[]) =>
    this.where((s) => uuids.includes(s.uuid));
  findAll = this.unanswered<[filter?: UserFilter], UserAr[]>('findAll');
}
