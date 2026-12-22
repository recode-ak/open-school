import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { RevokeAdminUc } from './revoke-admin.uc';
import {
  asAdmin,
  asMember,
  MEMBER_ID,
  MISSING_ID,
  makeEnv,
  REQ,
  T1,
  userState,
} from './user-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const revoke = (caller = asAdmin, userId = MEMBER_ID) =>
  new RevokeAdminUc(env.deps, UserModuleDef).handle({ userId }, caller, REQ);

beforeEach(() => {
  env = makeEnv();
});

describe('RevokeAdminUc', () => {
  it('администратор снимает: признака нет в ответе и в записи', async () => {
    env.seed(userState({ admin: true }));

    expect('admin' in expectOk(await revoke())).toBe(false);

    expect(env.stored(MEMBER_ID)).toEqual(
      userState({ updatedAt: T1, version: 1 }),
    );
  });

  it('не был администратором — записи нет', async () => {
    env.seed(userState());

    expectOk(await revoke());

    expect(env.users.saved).toEqual([]);
  });

  it('человека нет — USER_NOT_FOUND с uuid', async () => {
    const error = expectErr(
      await revoke(asAdmin, MISSING_ID),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: MISSING_ID });
  });

  it('не администратор — ACCESS_DENIED, признак цел', async () => {
    env.seed(userState({ admin: true }));

    const error = expectErr(await revoke(asMember), 'ACCESS_DENIED');

    expect(error.payload).toMatchObject({ rule: 'canManageAdmins' });
    expect(env.stored(MEMBER_ID).admin).toBe(true);
  });
});
