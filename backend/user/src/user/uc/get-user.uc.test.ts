import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetUserUc } from './get-user.uc';
import {
  asMember,
  MEMBER_ID,
  MISSING_ID,
  makeEnv,
  REQ,
  T0,
  userState,
} from './user-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetUserUc(env.deps, UserModuleDef);

beforeEach(() => {
  env = makeEnv();
});

describe('GetUserUc', () => {
  it('пользователь найден — публичный вид: номера и ника Telegram, ролей и зоны нет', async () => {
    env.seed(
      userState({ roles: ['MENTOR'], nick: 'ivan', timeZone: 'Asia/Oral' }),
    );

    const res = await uc().handle({ uuid: MEMBER_ID }, asMember, REQ);

    expect(expectOk(res)).toEqual({
      uuid: MEMBER_ID,
      name: 'Иван',
      createdAt: T0,
    });
  });

  it('пользователя нет — USER_NOT_FOUND с uuid в payload', async () => {
    const error = expectErr(
      await uc().handle({ uuid: MISSING_ID }, asMember, REQ),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: MISSING_ID });
  });
});
