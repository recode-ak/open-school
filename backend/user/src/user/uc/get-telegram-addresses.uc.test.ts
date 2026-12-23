import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef, type UserSubject } from '@o-scl/domain/user/contract';
import { SystemCaller } from 'dmg-core';
import { expectOk } from 'dmg-core/testing';
import { GetTelegramAddressesUc } from './get-telegram-addresses.uc';
import {
  MEMBER_ID,
  MISSING_ID,
  makeEnv,
  OTHER_ID,
  REQ,
  userState,
} from './user-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetTelegramAddressesUc(env.deps, UserModuleDef);
const system = new SystemCaller<UserSubject>({
  kind: 'useCase',
  module: 'probe',
  name: 'probe',
});

beforeEach(() => {
  env = makeEnv();
  env.seed(
    userState({ telegramId: 111 }),
    userState({ uuid: OTHER_ID, telegramId: 222 }),
  );
});

describe('GetTelegramAddressesUc', () => {
  it('адреса как есть, в порядке входа, одним запросом', async () => {
    // Фейк отдаёт записи в обратном порядке: порядок входа держит операция.
    const res = await uc().handle(
      { userIds: [MEMBER_ID, OTHER_ID] },
      system,
      REQ,
    );

    expect(expectOk(res)).toEqual({
      addresses: [
        { userId: MEMBER_ID, telegramId: 111 },
        { userId: OTHER_ID, telegramId: 222 },
      ],
    });
    expect(env.asked.byIds).toEqual([[MEMBER_ID, OTHER_ID]]);
  });

  it('нет профиля — пользователя нет в ответе, без ошибки', async () => {
    const res = await uc().handle(
      { userIds: [MEMBER_ID, MISSING_ID] },
      system,
      REQ,
    );

    expect(expectOk(res)).toEqual({
      addresses: [{ userId: MEMBER_ID, telegramId: 111 }],
    });
  });
});
