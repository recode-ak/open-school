import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetUserByTelegramIdUc } from './get-user-by-telegram-id.uc';
import {
  accountOf,
  asSystem,
  makeEnv,
  REQ,
  userState,
} from './user-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetUserByTelegramIdUc(env.deps, UserModuleDef);

beforeEach(() => {
  env = makeEnv();
});

describe('GetUserByTelegramIdUc', () => {
  it('пользователь найден по telegramId — учётная запись и ник рядом', async () => {
    const known = userState({ telegramId: 555, nick: 'ivan' });
    env.seed(known);

    const res = await uc().handle({ telegramId: 555 }, asSystem, REQ);

    expect(expectOk(res)).toStrictEqual({
      account: accountOf(known),
      nick: 'ivan',
    });
  });

  it('ника нет — нет и ключа', async () => {
    const known = userState({ telegramId: 555 });
    env.seed(known);

    const res = await uc().handle({ telegramId: 555 }, asSystem, REQ);

    expect(expectOk(res)).toStrictEqual({ account: accountOf(known) });
  });

  it('пользователя нет — USER_TELEGRAM_NOT_FOUND с номером в payload', async () => {
    env.seed(userState({ telegramId: 555 }));

    const error = expectErr(
      await uc().handle({ telegramId: 556 }, asSystem, REQ),
      'USER_TELEGRAM_NOT_FOUND',
    );

    expect(error.payload).toEqual({ telegramId: 556 });
  });
});
