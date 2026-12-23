import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetMyAccountUc } from './get-my-account.uc';
import {
  accountOf,
  MEMBER_ID,
  makeEnv,
  REQ,
  selfCaller,
  userState,
} from './user-uc.fixture';

// Своя учётная запись: uuid — из субъекта, во входе его нет — чужую запись не
// прочесть по построению (образец — `SetTimeZoneUc`).

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetMyAccountUc(env.deps, UserModuleDef);

beforeEach(() => {
  env = makeEnv();
});

describe('GetMyAccountUc', () => {
  it('своя запись из хранилища, а не копия субъекта: зона видна', async () => {
    env.seed(userState({ timeZone: 'Asia/Oral' }));
    const stale = selfCaller({ timeZone: 'Europe/Moscow' });

    const res = await uc().handle({}, stale, REQ);

    expect(expectOk(res)).toEqual(
      accountOf(userState({ timeZone: 'Asia/Oral' })),
    );
  });

  it('записи субъекта нет — USER_NOT_FOUND с его uuid', async () => {
    const error = expectErr(
      await uc().handle({}, selfCaller(), REQ),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: MEMBER_ID });
  });
});
