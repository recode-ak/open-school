import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { SystemCaller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetUserAccountUc } from './get-user-account.uc';
import {
  accountOf,
  MEMBER_ID,
  MISSING_ID,
  makeEnv,
  REQ,
  userState,
} from './user-uc.fixture';

// Учётная запись по uuid — системе (резолвер `Caller`); `callers` держит снимок
// `docs/state/`, здесь — проводка.

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetUserAccountUc(env.deps, UserModuleDef);
const system = new SystemCaller({
  kind: 'app',
  module: 'open-school-app',
  name: 'resolveCaller',
});

beforeEach(() => {
  env = makeEnv();
});

describe('GetUserAccountUc', () => {
  it('запись найдена — с признаком администратора и зоной', async () => {
    const state = userState({ admin: true, timeZone: 'Asia/Oral' });
    env.seed(state);

    const res = await uc().handle({ uuid: MEMBER_ID }, system, REQ);

    expect(expectOk(res)).toEqual(accountOf(state));
  });

  it('записи нет — USER_NOT_FOUND с uuid в payload', async () => {
    const error = expectErr(
      await uc().handle({ uuid: MISSING_ID }, system, REQ),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: MISSING_ID });
  });
});
