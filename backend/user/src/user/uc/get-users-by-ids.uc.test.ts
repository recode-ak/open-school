import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectOk } from 'dmg-core/testing';
import { GetUsersByIdsUc } from './get-users-by-ids.uc';
import {
  asMember,
  MEMBER_ID,
  MISSING_ID,
  makeEnv,
  OTHER_ID,
  REQ,
  THIRD_ID,
  userState,
  viewOf,
} from './user-uc.fixture';

// Ответ — человек целиком; `unavailable` заполняет подключение к сервису, у
// своего модуля он пуст.

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetUsersByIdsUc(env.deps, UserModuleDef);
const ivan = userState({ name: 'Иван' });
const maria = userState({ uuid: OTHER_ID, name: 'Мария', telegramId: 222 });
const nina = userState({ uuid: THIRD_ID, name: 'Нина', telegramId: 333 });

beforeEach(() => {
  env = makeEnv();
  env.seed(ivan, maria, nina);
});

describe('GetUsersByIdsUc', () => {
  it('порядок запроса и дедуп: повтор uuid не удваивает человека', async () => {
    // Фейк отдаёт записи в обратном порядке: порядок входа держит операция.
    const res = await uc().handle(
      { userIds: [OTHER_ID, MEMBER_ID, OTHER_ID, THIRD_ID] },
      asMember,
      REQ,
    );

    expect(expectOk(res)).toEqual({
      users: [maria, ivan, nina].map(viewOf),
      unavailable: [],
    });
    expect(env.asked.byIds).toEqual([[OTHER_ID, MEMBER_ID, THIRD_ID]]);
  });

  it('неизвестного нет ни в users, ни в unavailable', async () => {
    const res = await uc().handle(
      { userIds: [MEMBER_ID, MISSING_ID] },
      asMember,
      REQ,
    );

    expect(expectOk(res)).toEqual({ users: [viewOf(ivan)], unavailable: [] });
  });

  it('больше 100 идентификаторов — ответ одним запросом к репозиторию', async () => {
    const strangers = Array.from({ length: 100 }, () => crypto.randomUUID());

    const res = await uc().handle(
      { userIds: [...strangers, MEMBER_ID] },
      asMember,
      REQ,
    );

    expect(expectOk(res).users).toEqual([viewOf(ivan)]);
    expect(env.asked.byIds).toHaveLength(1);
  });
});
