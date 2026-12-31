import type { UserView } from '@o-scl/domain/user/contract';
import { ok } from 'dmg-core';

/** Человек ответа `user` для тестов экранов: номер есть всегда, как у модуля. */
export const userOf = (
  init: Pick<UserView, 'uuid' | 'name'> & Partial<UserView>,
): UserView => ({
  telegramId: 100_000_001,
  createdAt: Date.UTC(2026, 5, 1, 10),
  ...init,
});

/** Ответ `getUsersByIds`: модуль знает этих людей, недоступных нет. */
export const usersFound = (...users: readonly UserView[]) =>
  ok({ users: [...users], unavailable: [] });

/** Ответ `getUsersByIds` по таблице имён: кого в ней нет, профиля нет. */
export const usersNamed =
  (names: Readonly<Record<string, string>>) =>
  ({ input }: { readonly input: unknown }) =>
    usersFound(
      ...(input as { userIds: string[] }).userIds.flatMap((uuid) => {
        const name = names[uuid];
        return name === undefined ? [] : [userOf({ uuid, name })];
      }),
    );
