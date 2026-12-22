import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GrantAdminUc } from './grant-admin.uc';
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
const grant = (caller = asAdmin, userId = MEMBER_ID) =>
  new GrantAdminUc(env.deps, UserModuleDef).handle({ userId }, caller, REQ);

beforeEach(() => {
  env = makeEnv();
});

describe('GrantAdminUc', () => {
  it('администратор назначает: признак в ответе и в записи', async () => {
    env.seed(userState());

    expect(expectOk(await grant()).admin).toBe(true);

    expect(env.stored(MEMBER_ID)).toEqual(
      userState({ admin: true, updatedAt: T1, version: 1 }),
    );
  });

  it('уже администратор — записи нет', async () => {
    env.seed(userState({ admin: true }));

    expectOk(await grant());

    expect(env.users.saved).toEqual([]);
  });

  it('человека нет — USER_NOT_FOUND с uuid', async () => {
    const error = expectErr(await grant(asAdmin, MISSING_ID), 'USER_NOT_FOUND');

    expect(error.payload).toEqual({ uuid: MISSING_ID });
  });

  it('не администратор, о себе — ACCESS_DENIED, запись цела', async () => {
    env.seed(userState());

    const error = expectErr(await grant(asMember), 'ACCESS_DENIED');

    expect(error.payload).toMatchObject({ rule: 'canManageAdmins' });
    expect(env.users.saved).toEqual([]);
  });
});
