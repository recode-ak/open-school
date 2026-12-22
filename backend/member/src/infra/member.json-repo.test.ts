import { MemberAr, type MemberState } from '@o-scl/domain/member';
import { expectOk, RepoContract, testUuid } from 'dmg-core/testing';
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

new RepoContract<MemberAr, MemberState, MemberRepo>({
  name: 'MemberJsonRepo',
  real: (path) => new MemberJsonRepo(path),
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
