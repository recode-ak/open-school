import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetTelegramNicksUc } from './get-telegram-nicks.uc';
import {
  asMember,
  MEMBER_ID,
  MISSING_ID,
  makeEnv,
  OTHER_ID,
  REQ,
  userState,
} from './user-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetTelegramNicksUc(env.deps, UserModuleDef);
const idsOf = (count: number) =>
  Array.from({ length: count }, () => crypto.randomUUID());

beforeEach(() => {
  env = makeEnv();
});

describe('GetTelegramNicksUc', () => {
  it('ники в порядке входа, одним запросом; кроме ника о человеке ничего', async () => {
    // Фейк отдаёт записи в обратном порядке: порядок входа держит операция.
    env.seed(
      userState({ nick: 'ivan' }),
      userState({ uuid: OTHER_ID, telegramId: 222, nick: 'maria' }),
    );

    const res = await uc().handle(
      { userIds: [MEMBER_ID, OTHER_ID] },
      asMember,
      REQ,
    );

    expect(expectOk(res)).toEqual({
      nicks: [
        { userId: MEMBER_ID, nick: 'ivan' },
        { userId: OTHER_ID, nick: 'maria' },
      ],
    });
    expect(env.asked.byIds).toEqual([[MEMBER_ID, OTHER_ID]]);
  });

  it('ника нет или человек неизвестен — нет в ответе, без ошибки', async () => {
    env.seed(
      userState(),
      userState({ uuid: OTHER_ID, telegramId: 222, nick: 'maria' }),
    );

    const res = await uc().handle(
      { userIds: [MEMBER_ID, MISSING_ID, OTHER_ID] },
      asMember,
      REQ,
    );

    expect(expectOk(res)).toEqual({
      nicks: [{ userId: OTHER_ID, nick: 'maria' }],
    });
  });

  it('100 человек — порог, запрос проходит', async () => {
    const userIds = idsOf(100);

    expectOk(await uc().handle({ userIds }, asMember, REQ));

    expect(env.asked.byIds).toEqual([userIds]);
  });

  it('101 человек — INPUT_VALIDATION, репозиторий не спрашивается', async () => {
    expectErr(
      await uc().handle({ userIds: idsOf(101) }, asMember, REQ),
      'INPUT_VALIDATION',
    );
    expect(env.asked.byIds).toEqual([]);
  });
});
