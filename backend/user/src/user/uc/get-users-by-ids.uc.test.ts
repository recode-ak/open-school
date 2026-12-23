import { beforeEach, describe, expect, it } from 'bun:test';
import type { UserState } from '@o-scl/domain/user';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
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
} from './user-uc.fixture';

// Перенос `api/user/get-users-by-ids-uc.test.ts` (5 → 4: «возвращает всех»
// слилось с порядком). Порог 100 — граница схемы входа Def. Ответ — публичный
// вид: записи фикстур без ника, источника имени и канала.

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetUsersByIdsUc(env.deps, UserModuleDef);
const ivan = userState({ name: 'Иван' });
const maria = userState({ uuid: OTHER_ID, name: 'Мария', telegramId: 222 });
const nina = userState({ uuid: THIRD_ID, name: 'Нина', telegramId: 333 });
const shown = ({ uuid, name, createdAt }: UserState) => ({
  uuid,
  name,
  createdAt,
});

beforeEach(() => {
  env = makeEnv();
  env.seed(ivan, maria, nina);
});

describe('GetUsersByIdsUc', () => {
  it('пустой вход — пустой список, репозиторий не спрашивается', async () => {
    expect(expectOk(await uc().handle({ userIds: [] }, asMember, REQ))).toEqual(
      [],
    );
    expect(env.asked.byIds).toEqual([]);
  });

  it('порядок запроса и дедуп: повтор uuid не удваивает карточку', async () => {
    const res = await uc().handle(
      { userIds: [OTHER_ID, MEMBER_ID, OTHER_ID, THIRD_ID] },
      asMember,
      REQ,
    );

    expect(expectOk(res)).toEqual([maria, ivan, nina].map(shown));
    expect(env.asked.byIds).toEqual([[OTHER_ID, MEMBER_ID, THIRD_ID]]);
  });

  it('часть не найдена — вернулись найденные, пропуск — warn в журнале', async () => {
    const res = await uc().handle(
      { userIds: [MEMBER_ID, MISSING_ID] },
      asMember,
      REQ,
    );

    expect(expectOk(res)).toEqual([shown(ivan)]);
    const warns = env.logs.filter((r) => r.level === 'warn');
    expect(warns).toHaveLength(1);
    expect(warns[0]?.source).toBe('user');
  });

  it('больше 100 идентификаторов — INPUT_VALIDATION, репозиторий не спрашивается', async () => {
    const userIds = Array.from({ length: 101 }, () => crypto.randomUUID());

    expectErr(
      await uc().handle({ userIds }, asMember, REQ),
      'INPUT_VALIDATION',
    );
    expect(env.asked.byIds).toEqual([]);
  });
});
