import { UserAr, type UserState } from '@o-scl/domain/user';
import type { UserView } from '@o-scl/domain/user/contract';
import { type Identified, SystemCaller, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { UserRepoFake } from '../user.repo.fake';

/** Общие данные тестов UC пользователей (фейк репозитория, субъекты). */
export const REQ = TEST_TRACE;
export const T0 = Date.UTC(2026, 5, 1, 10);
export const T1 = Date.UTC(2026, 5, 2, 12);

export const THIRD_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const MEMBER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const OTHER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const MISSING_ID = '99999999-9999-4999-8999-999999999999';

export const userState = (overrides: Partial<UserState> = {}): UserState => ({
  uuid: MEMBER_ID,
  name: 'Иван',
  telegramId: 111,
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...overrides,
});

/** Ответ операций о записи: без Telegram, даты изменения и версии. */
export const accountOf = ({
  telegramId: _,
  nick: _nick,
  updatedAt: _updatedAt,
  version: _version,
  ...account
}: UserState): UserView => account;

/** Субъект вызова — сам человек. */
export const asMember = new UserCaller(UserAr.restore(userState()));

/** Вызов от системы: субъекта у него нет. */
export const asSystem = new SystemCaller<Identified>({
  kind: 'app',
  module: 'probe',
  name: 'probe',
});

/**
 * Субъект «сам человек» без записи в репозитории: по умолчанию `MEMBER_ID`.
 * Копия записи в `known` раннера может устареть или записи в репозитории нет.
 */
export const selfCaller = (overrides: Partial<UserState> = {}) =>
  new UserCaller(UserAr.restore(userState(overrides)));

/**
 * Окружение UC: часы стоят на `T1`, фейк репозитория с подключёнными к его
 * памяти выборками (`findByTelegramId`, `findByIds` — в обратном порядке,
 * чтобы порядок запроса держал UC).
 */
export function makeEnv() {
  const ctx = testAppContext({ at: T1 });
  const users = new UserRepoFake();
  const known = new Set<string>();
  const rows = (): UserAr[] => {
    for (const saved of users.saved) known.add(saved.uuid);
    return [...known]
      .map((id) => users.restored(id))
      .filter((u): u is UserAr => u !== undefined);
  };
  const asked = { byIds: [] as string[][] };

  users.findByTelegramId = async (telegramId: number) =>
    rows().find((u) => u.telegram().telegramId === telegramId);
  users.findByIds = async (ids: string[]) => {
    asked.byIds.push(ids);
    return rows()
      .filter((u) => ids.includes(u.uuid))
      .reverse();
  };

  const seed = (...states: UserState[]) => {
    users.seed(...states);
    for (const s of states) known.add(s.uuid);
  };
  /**
   * Субъект «сам человек»: запись сидится в репозиторий, а `UserCaller` строится
   * над `UserAr.restore` той же записи (так вызывает раннер от имени человека).
   */
  const seedSelf = (overrides: Partial<UserState> = {}) => {
    seed(userState(overrides));
    return selfCaller(overrides);
  };
  return {
    deps: { app: ctx.app, facades: new ModuleFacades(), users },
    users,
    seed,
    seedSelf,
    asked,
    logs: ctx.logs,
    stored: (uuid: string) => users.restoredOrThrow(uuid).snapshot(),
  };
}
