import { beforeEach, describe, expect, it } from 'bun:test';
import { MemberModuleDef } from '@o-scl/domain/member';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetMemberUc } from './get-member.uc';
import {
  asSystem,
  makeEnv,
  memberState,
  PERSON_ID,
  REQ,
  UNKNOWN_ID,
} from './member-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const get = (uuid: string) =>
  new GetMemberUc(env.deps, MemberModuleDef).handle({ uuid }, asSystem, REQ);

beforeEach(() => {
  env = makeEnv();
  env.members.seed(memberState({ roles: ['AUTHOR'], directChannel: 'open' }));
});

describe('GetMemberUc', () => {
  it('система получает роли и личку — без дат и версии записи', async () => {
    expect(expectOk(await get(PERSON_ID))).toEqual({
      uuid: PERSON_ID,
      roles: ['AUTHOR'],
      directChannel: 'open',
    });
  });

  it('записи нет — MEMBER_NOT_FOUND с uuid', async () => {
    const error = expectErr(await get(UNKNOWN_ID), 'MEMBER_NOT_FOUND');

    expect(error.payload).toEqual({ uuid: UNKNOWN_ID });
  });
});
