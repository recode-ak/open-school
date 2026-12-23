import { beforeEach, describe, expect, it } from 'bun:test';
import { MemberModuleDef } from '@o-scl/domain/member';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GrantRoleUc } from './grant-role.uc';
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

let env: ReturnType<typeof makeEnv>;
const grant = (caller = asModerator, userId = PERSON_ID) =>
  new GrantRoleUc(env.deps, MemberModuleDef).handle(
    { userId, role: 'AUTHOR' },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('GrantRoleUc', () => {
  it('записи нет — заводит её с ролью; человека сверяет user', async () => {
    expect(expectOk(await grant())).toEqual({
      uuid: PERSON_ID,
      roles: ['AUTHOR'],
    });

    expect(env.stored(PERSON_ID).roles).toEqual(['AUTHOR']);
    expect(env.users.received.map((call) => call.input)).toEqual([
      { userIds: [PERSON_ID] },
    ]);
  });

  it('запись есть — роль добавлена, личка цела', async () => {
    env.members.seed(memberState({ directChannel: 'blocked' }));

    expectOk(await grant());

    expect(env.stored(PERSON_ID)).toEqual(
      memberState({
        roles: ['AUTHOR'],
        directChannel: 'blocked',
        updatedAt: T1,
        version: 1,
      }),
    );
  });

  it('роль уже есть — ответ тот же, записи нет', async () => {
    env.members.seed(memberState({ roles: ['AUTHOR'] }));

    expect(expectOk(await grant()).roles).toEqual(['AUTHOR']);

    expect(env.members.saved).toEqual([]);
  });

  it('человека нет — USER_NOT_FOUND, участник не заведён', async () => {
    const error = expectErr(
      await grant(asModerator, UNKNOWN_ID),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: UNKNOWN_ID });
    expect(env.members.saved).toEqual([]);
  });

  it('человек недоступен — SERVICE_UNAVAILABLE, а не «нет такого»; участник не заведён', async () => {
    const error = expectErr(
      await grant(asModerator, SILENT_ID),
      'SERVICE_UNAVAILABLE',
    );

    expect(error.payload).toEqual({ service: 'user' });
    expect(env.members.saved).toEqual([]);
  });

  it.each([PERSON_ID, UNKNOWN_ID])(
    'не модератор — отказ в праве, user не спрошен: %s',
    async (userId) => {
      const error = expectErr(await grant(asPerson, userId), 'ACCESS_DENIED');

      expect(error.payload).toMatchObject({ rule: 'canManageRoles' });
      expect(env.users.received).toEqual([]);
      expect(env.members.saved).toEqual([]);
    },
  );
});
