import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef, type UserSubject } from '@o-scl/domain/user/contract';
import { SystemCaller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { JoinCommunityUc } from './join-community.uc';
import {
  MEMBER_ID,
  MISSING_ID,
  makeEnv,
  REQ,
  T1,
  userState,
} from './user-uc.fixture';

// Сигнал сообщества зовёт UC от системы; человеку (даже администратору) он
// закрыт `callers: ['system']` (MAN-11).

let env: ReturnType<typeof makeEnv>;
const uc = () => new JoinCommunityUc(env.deps, UserModuleDef);
const system = new SystemCaller<UserSubject>({
  kind: 'useCase',
  module: 'probe',
  name: 'probe',
});
const input = { userId: MEMBER_ID, community: 'school' as const };

beforeEach(() => {
  env = makeEnv();
  env.seed(userState());
});

describe('JoinCommunityUc', () => {
  it('система: гость получает SUBSCRIBER, запись сохранена, версия и время обновлены', async () => {
    const res = await uc().handle(input, system, REQ);

    expect(expectOk(res)).toEqual({});
    expect(env.stored(MEMBER_ID)).toMatchObject({
      roles: ['GUEST', 'SUBSCRIBER'],
      updatedAt: T1,
      version: 1,
    });
  });

  it('пользователя нет — USER_NOT_FOUND с uuid', async () => {
    const error = expectErr(
      await uc().handle({ ...input, userId: MISSING_ID }, system, REQ),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: MISSING_ID });
    expect(env.users.saved).toEqual([]);
  });
});
