import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { MemberAr, type MemberState } from '@o-scl/domain/member';
import { VersionConflict } from 'dmg-core/app';
import {
  expectOk,
  RepoContract,
  type RepoScenario,
  testUuid,
  useTempDir,
} from 'dmg-core/testing';
import type { MemberRepo } from '../member/member.repo';
import { MemberRepoFake } from '../member/member.repo.fake';
import { MemberJsonRepo } from './member.json-repo';

const T0 = Date.UTC(2026, 4, 1, 12);
const U1 = testUuid(1);
const U2 = testUuid(2);
const U3 = testUuid(3);
const ABSENT = testUuid(9);

const row = (uuid: string): MemberState => ({
  uuid,
  roles: ['AUTHOR'],
  directChannel: 'blocked',
  createdAt: T0,
  updatedAt: T0,
  version: 0,
});

/** Пустой файл участников, если сценарий своего не положил: так каталог готовит установка. */
const withFile = (path: string): string => {
  if (!existsSync(path)) writeFileSync(path, '[]');
  return path;
};

/**
 * Контракт без С-5 («файла нет — `VersionConflict`»): без файла это хранилище не
 * отвечает вовсе — свои случаи ниже.
 */
class MemberRepoContract extends RepoContract<
  MemberAr,
  MemberState,
  MemberRepo
> {
  override scenarios(): readonly RepoScenario[] {
    return super.scenarios().filter(({ name }) => !name.startsWith('С-5 '));
  }
}

new MemberRepoContract({
  name: 'MemberJsonRepo',
  real: (path) => new MemberJsonRepo(withFile(path)),
  fake: () => new MemberRepoFake(),
  sample: (uuid) => expectOk(MemberAr.create({ uuid }, T0)),
  restore: MemberAr.restore,
  queries: [
    {
      name: 'findByIds: без записи — пропуск',
      rows: [row(U1), row(U2), row(U3)],
      ask: (repo) => repo.findByIds([U3, ABSENT, U1]),
      expect: [U1, U3],
      order: 'any',
    },
  ],
}).describe();

describe('MemberJsonRepo: своё', () => {
  const dir = useTempDir('member-json-repo-');
  const FILE = 'members.json';
  const fresh = () => expectOk(MemberAr.create({ uuid: U1 }, T0));

  it.each<{ title: string; ask: (repo: MemberRepo) => Promise<unknown> }>([
    { title: 'findById', ask: (repo) => repo.findById(U1) },
    { title: 'findByIds', ask: (repo) => repo.findByIds([U1]) },
    { title: 'первая запись', ask: (repo) => repo.save(fresh()) },
    {
      title: 'запись прочитанного до пропажи',
      ask: (repo) => repo.save(MemberAr.restore(row(U1))),
    },
  ])(
    'файла нет: $title — исключение с путём, файл не заведён',
    async ({ ask }) => {
      const repo = new MemberJsonRepo(dir().file(FILE));

      const error = await ask(repo).then(
        () => undefined,
        (e: unknown) => e,
      );

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(VersionConflict);
      expect((error as Error).message).toContain(dir().file(FILE));
      expect(readdirSync(dir().path)).toEqual([]);
    },
  );

  it('список пуст, агрегат восстановлен — VersionConflict, файл прежний', async () => {
    const repo = new MemberJsonRepo(withFile(dir().file(FILE)));

    await expect(repo.save(MemberAr.restore(row(U1)))).rejects.toBeInstanceOf(
      VersionConflict,
    );

    expect(await Bun.file(dir().file(FILE)).text()).toBe('[]');
  });
});
