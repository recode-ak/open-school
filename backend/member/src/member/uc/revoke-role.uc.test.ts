import { beforeEach, describe, expect, it } from 'bun:test';
import { MemberModuleDef } from '@o-scl/domain/member';
import { expectErr, expectOk } from 'dmg-core/testing';
import {
  asModerator,
  asPerson,
  makeEnv,
  memberState,
  PERSON_ID,
  REQ,
  SILENT_ID,
  T1,
  UNKNOWN_ID,
} from './member-uc.fixture';
import { RevokeRoleUc } from './revoke-role.uc';

let env: ReturnType<typeof makeEnv>;
const revoke = (caller = asModerator, userId = PERSON_ID) =>
  new RevokeRoleUc(env.deps, MemberModuleDef).handle(
    { userId, role: 'AUTHOR' },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('RevokeRoleUc', () => {
  it('роль снята, личка цела', async () => {
    env.members.seed(
      memberState({ roles: ['AUTHOR'], directChannel: 'blocked' }),
    );

    expect(expectOk(await revoke())).toEqual({
      uuid: PERSON_ID,
      roles: [],
      directChannel: 'blocked',
    });

    expect(env.stored(PERSON_ID)).toEqual(
      memberState({ directChannel: 'blocked', updatedAt: T1, version: 1 }),
    );
  });

  it('роли нет — записи нет', async () => {
    env.members.seed(memberState());

    expectOk(await revoke());

    expect(env.members.saved).toEqual([]);
  });

  it('записи участника нет — ответ без ролей, запись не заведена', async () => {
    expect(expectOk(await revoke())).toEqual({ uuid: PERSON_ID, roles: [] });

    expect(env.members.saved).toEqual([]);
  });

  it('человека нет — USER_NOT_FOUND', async () => {
    const error = expectErr(
      await revoke(asModerator, UNKNOWN_ID),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: UNKNOWN_ID });
  });

  it('человек недоступен — SERVICE_UNAVAILABLE, роль на месте', async () => {
    env.members.seed(memberState({ uuid: SILENT_ID, roles: ['AUTHOR'] }));

    expectErr(await revoke(asModerator, SILENT_ID), 'SERVICE_UNAVAILABLE');

    expect(env.members.saved).toEqual([]);
  });

  it.each([PERSON_ID, UNKNOWN_ID])(
    'не модератор — отказ в праве, user не спрошен: %s',
    async (userId) => {
      env.members.seed(memberState({ roles: ['AUTHOR'] }));

      const error = expectErr(await revoke(asPerson, userId), 'ACCESS_DENIED');

      expect(error.payload).toMatchObject({ rule: 'canManageRoles' });
      expect(env.users.received).toEqual([]);
      expect(env.members.saved).toEqual([]);
    },
  );
});
