import { beforeEach, describe, expect, it } from 'bun:test';
import type { UserState } from '@o-scl/domain/user';
import { UserAr } from '@o-scl/domain/user';
import { VersionConflict } from 'dmg-core/app';
import { expectOk, RepoContract, testUuid, useTempDir } from 'dmg-core/testing';
import type { UserRepo } from '../user/user.repo';
import { UserRepoFake } from '../user/user.repo.fake';
import { UserJsonRepo } from './user.json-repo';

const T0 = Date.UTC(2026, 4, 1, 12);
const U1 = testUuid(1);
const U2 = testUuid(2);
const U3 = testUuid(3);
const U4 = testUuid(4);
const U5 = testUuid(5);
const U6 = testUuid(6);
const ABSENT = testUuid(9);

const at = (month: number, day: number, hour = 12) =>
  Date.UTC(2026, month - 1, day, hour);

const row = (
  uuid: string,
  name: string,
  telegramId: number,
  createdAt: number,
): UserState => ({
  uuid,
  name,
  telegramId,
  createdAt,
  updatedAt: createdAt,
  version: 0,
});

const IVAN = row(U1, 'Иван', 123, at(5, 1));
const PETR = row(U2, 'Петр', 456, at(5, 1));
const MARIA = row(U3, 'Мария', 789, at(5, 1));
const PETR_GUEST = row(U4, 'Петр Гость', 111, at(1, 1, 10));
const ANNA = row(U5, 'Анна', 222, at(3, 15, 14));
const BORIS = row(U6, 'Борис', 333, at(6, 1, 8));

const six = (): UserState[] => [IVAN, PETR, MARIA, PETR_GUEST, ANNA, BORIS];

new RepoContract<UserAr, UserState, UserRepo>({
  name: 'UserJsonRepo',
  real: (path) => new UserJsonRepo(path),
  fake: () => new UserRepoFake(),
  sample: (uuid) =>
    expectOk(UserAr.create({ uuid, name: 'Пользователь', telegramId: 1 }, T0)),
  restore: UserAr.restore,
  queries: [
    {
      name: 'findByTelegramId',
      rows: six(),
      ask: async (repo) => {
        const ar = await repo.findByTelegramId(123);
        return ar ? [ar] : [];
      },
      expect: [U1],
    },
    {
      name: 'findByTelegramId: нет записи',
      rows: six(),
      ask: async (repo) => {
        const ar = await repo.findByTelegramId(999_999);
        return ar ? [ar] : [];
      },
      expect: [],
    },
    {
      name: 'findByIds',
      rows: six(),
      ask: (repo) => repo.findByIds([U1, ABSENT, U3]),
      expect: [U1, U3],
      order: 'any',
    },
    {
      name: 'findAll',
      rows: six(),
      ask: (repo) => repo.findAll({}),
      expect: [U1, U2, U3, U4, U5, U6],
      order: 'any',
      on: 'real',
    },
    {
      name: 'findAll: name',
      rows: six(),
      ask: (repo) => repo.findAll({ name: 'Иван' }),
      expect: [U1],
      on: 'real',
    },
    {
      name: 'findAll: name — подстрока',
      rows: six(),
      ask: (repo) => repo.findAll({ name: 'Петр' }),
      expect: [U2, U4],
      order: 'any',
      on: 'real',
    },
    {
      name: 'findAll: name — регистронезависимо',
      rows: six(),
      ask: (repo) => repo.findAll({ name: 'мария' }),
      expect: [U3],
      on: 'real',
    },
    {
      name: 'findAll: sort createdAt:asc',
      rows: six(),
      ask: (repo) => repo.findAll({ sort: 'createdAt:asc' }),
      expect: [U4, U5, U1, U2, U3, U6],
      on: 'real',
    },
    {
      name: 'findAll: sort createdAt:desc',
      rows: six(),
      ask: (repo) => repo.findAll({ sort: 'createdAt:desc' }),
      expect: [U6, U1, U2, U3, U5, U4],
      on: 'real',
    },
    {
      name: 'findAll: sort name:asc',
      rows: six(),
      ask: (repo) => repo.findAll({ sort: 'name:asc' }),
      expect: [U5, U6, U1, U3, U2, U4],
      on: 'real',
    },
    {
      name: 'findAll: limit',
      rows: six(),
      ask: (repo) => repo.findAll({ limit: 2 }),
      expect: [U1, U2],
      order: 'any',
      on: 'real',
    },
    {
      name: 'findAll: limit 0',
      rows: six(),
      ask: (repo) => repo.findAll({ limit: 0 }),
      expect: [],
      on: 'real',
    },
    {
      name: 'findAll: name + sort name:asc',
      rows: six(),
      ask: (repo) => repo.findAll({ name: 'а', sort: 'name:asc' }),
      expect: [U5, U1, U3],
      on: 'real',
    },
    {
      name: 'findAll: name + limit',
      rows: six(),
      ask: (repo) => repo.findAll({ name: 'Петр', limit: 1 }),
      expect: [U2],
      order: 'any',
      on: 'real',
    },
    {
      name: 'findAll: все условия',
      rows: six(),
      ask: (repo) =>
        repo.findAll({
          name: 'борис',
          sort: 'createdAt:asc',
          limit: 5,
        }),
      expect: [U6],
      on: 'real',
    },
  ],
}).describe();

describe('UserJsonRepo: один номер Telegram — одна запись', () => {
  const dir = useTempDir('user-json-repo-');
  const file = () => dir().file('users.json');
  const stored = async (): Promise<UserState[]> => Bun.file(file()).json();

  it('две новые записи с одним номером разом — одна записана, вторая — VersionConflict', async () => {
    const repo = new UserJsonRepo(file());
    const fresh = (uuid: string) =>
      expectOk(UserAr.create({ uuid, name: 'Новичок', telegramId: 555 }, T0));

    const [first, second] = await Promise.allSettled([
      repo.save(fresh(U1)),
      repo.save(fresh(U2)),
    ]);

    expect(first.status).toBe('fulfilled');
    expect(second).toMatchObject({
      status: 'rejected',
      reason: expect.any(VersionConflict),
    });
    expect((await stored()).map((r) => r.uuid)).toEqual([U1]);
  });

  it.each([
    [U1, U2],
    [U2, U1],
  ])(
    'в файле двое с одним номером — правка %s проходит, %s цел',
    async (edited, other) => {
      const twins = [IVAN, { ...PETR, telegramId: IVAN.telegramId }];
      await Bun.write(file(), JSON.stringify(twins));
      const repo = new UserJsonRepo(file());
      const ar = await repo.findById(edited);
      if (ar === undefined) throw new Error('нет записи');
      expectOk(ar.syncNick('new_nick', T0));

      await repo.save(ar);

      const rows = await stored();
      expect(rows).toHaveLength(2);
      expect(rows.find((r) => r.uuid === edited)?.nick).toBe('new_nick');
      expect(rows.find((r) => r.uuid === other)).toEqual(
        twins.find((r) => r.uuid === other),
      );
    },
  );
});

// Прежний вид — ключ `roles`: схема его отбрасывает, и первая же запись стёрла
// бы роль автора и личку всех, кого ещё не перенесли.
describe('UserJsonRepo: рядом лежит запись прежнего вида', () => {
  const dir = useTempDir('user-json-repo-old-');
  const file = () => dir().file('users.json');
  const OLD = { ...IVAN, roles: ['ADMIN', 'AUTHOR'], directChannel: 'blocked' };
  const before = JSON.stringify([OLD, PETR], null, 1);

  /** Отказ записи; прошла — ошибка теста. */
  const refusalOf = (ar: UserAr) =>
    new UserJsonRepo(file()).save(ar).then(
      () => {
        throw new Error('запись прошла');
      },
      (error: Error) => error,
    );

  const known = async (uuid: string) => {
    const ar = await new UserJsonRepo(file()).findById(uuid);
    if (ar === undefined) throw new Error('нет записи');
    expectOk(ar.syncNick('new_nick', T0));
    return ar;
  };

  beforeEach(() => Bun.write(file(), before));

  it.each([
    ['правка соседа', () => known(U2)],
    ['правка самой прежней', () => known(U1)],
    [
      'новый человек',
      async () =>
        expectOk(
          UserAr.create({ uuid: U3, name: 'Новичок', telegramId: 555 }, T0),
        ),
    ],
  ])('%s — отказ, но не VersionConflict; файл байт в байт', async (_, edit) => {
    const error = await refusalOf(await edit());

    expect(error.message).toContain('прежнего вида — 1');
    expect(error).not.toBeInstanceOf(VersionConflict);
    expect(await Bun.file(file()).text()).toBe(before);
  });

  it('читается, но прав и лички не даёт', async () => {
    const ar = await new UserJsonRepo(file()).findById(U1);

    expect(ar?.isAdmin()).toBe(false);
    expect(ar?.view()).toEqual({
      uuid: U1,
      name: OLD.name,
      createdAt: OLD.createdAt,
    });
  });
});
