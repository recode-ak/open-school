import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { ListUsersUc } from './list-users.uc';
import {
  accountOf,
  asAdmin,
  MEMBER_ID,
  makeEnv,
  OTHER_ID,
  REQ,
  userState,
} from './user-uc.fixture';

// Логика фильтра — в тесте
// репозитория (TST-08): здесь только проброс входа и вид ответа.

let env: ReturnType<typeof makeEnv>;
const uc = () => new ListUsersUc(env.deps, UserModuleDef);

beforeEach(() => {
  env = makeEnv();
});

describe('ListUsersUc', () => {
  it('фильтр уходит в findAll как есть, ответ — UserView найденных', async () => {
    const ivan = userState({ name: 'Иван' });
    const maria = userState({ uuid: OTHER_ID, name: 'Мария', telegramId: 222 });
    env.seed(ivan, maria);
    const filter = {
      limit: 5,
      role: 'MENTOR',
      name: 'ив',
      sort: 'name:asc',
    } as const;

    const res = await uc().handle(filter, asAdmin, REQ);

    expect(env.asked.filters).toEqual([filter]);
    expect(expectOk(res).map((u) => u.uuid)).toEqual([MEMBER_ID, OTHER_ID]);
    expect(expectOk(res)[0]).toEqual(accountOf(ivan));
  });

  it('пустой вход — limit 20 и сортировка createdAt:desc по умолчанию', async () => {
    expectOk(await uc().handle({}, asAdmin, REQ));

    expect(env.asked.filters).toEqual([{ limit: 20, sort: 'createdAt:desc' }]);
  });

  it('limit — не больше 100: 100 проходит, 101 — INPUT_VALIDATION, выборки нет', async () => {
    expectOk(await uc().handle({ limit: 100 }, asAdmin, REQ));
    expectErr(
      await uc().handle({ limit: 101 }, asAdmin, REQ),
      'INPUT_VALIDATION',
    );

    expect(env.asked.filters).toHaveLength(1);
  });
});
