import type { UserAr } from '@o-scl/domain/user';
import type { Repository } from 'dmg-core/app';

/** Порт репозитория пользователей: принимает и возвращает Ar (API-03). */
export type UserRepo = Repository<UserAr> & {
  findById(uuid: string): Promise<UserAr | undefined>;

  findByTelegramId(telegramId: number): Promise<UserAr | undefined>;

  /**
   * Пользователи по списку uuid; неизвестные пропускаются. Порядок не
   * гарантирован — порядок запроса и дедуп собирает UC.
   */
  findByIds(uuids: string[]): Promise<UserAr[]>;
};
