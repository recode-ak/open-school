import { beforeEach, describe, expect, it } from 'bun:test';
import { USER_NAME_DEFAULT, UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { RenameUserUc } from './rename-user.uc';
import {
  asSystem,
  MEMBER_ID,
  makeEnv,
  REQ,
  selfCaller,
  T1,
} from './user-uc.fixture';

// Проводка: субъект из вызова, правило имени — схема `UserName` (её тест — в
// домене), ветки Ar — в `user.ar.test.ts`. `callers` и разбор схем — фреймворк.

let env: ReturnType<typeof makeEnv>;
const uc = () => new RenameUserUc(env.deps, UserModuleDef);

beforeEach(() => {
  env = makeEnv();
});

describe('RenameUserUc', () => {
  it('человек меняет своё имя: UserView, запись сохранена с nameSource given', async () => {
    const self = env.seedSelf({
      nameSource: 'default',
      name: USER_NAME_DEFAULT,
    });

    const view = expectOk(await uc().handle({ name: 'Марина' }, self, REQ));

    expect(view).toMatchObject({ name: 'Марина', nameSource: 'given' });
    expect(env.stored(MEMBER_ID)).toMatchObject({
      name: 'Марина',
      nameSource: 'given',
      updatedAt: T1,
      version: 1,
    });
  });

  it('имя не подходит (представитель) — INPUT_VALIDATION схемы входа, записи нет', async () => {
    const self = env.seedSelf({
      nameSource: 'default',
      name: USER_NAME_DEFAULT,
    });

    expectErr(await uc().handle({ name: '.' }, self, REQ), 'INPUT_VALIDATION');

    expect(env.users.saved).toEqual([]);
  });

  it('то же имя при nameSource given — ответ тот же, записи нет', async () => {
    const self = env.seedSelf({ name: 'Марина', nameSource: 'given' });

    const view = expectOk(await uc().handle({ name: 'Марина' }, self, REQ));

    expect(view.name).toBe('Марина');
    expect(env.users.saved).toEqual([]);
  });

  it('записи субъекта нет — USER_NOT_FOUND с его uuid', async () => {
    const error = expectErr(
      await uc().handle({ name: 'Марина' }, selfCaller(), REQ),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: MEMBER_ID });
    expect(env.users.saved).toEqual([]);
  });

  it('система без человека — UNAUTHORIZED, записи нет', async () => {
    expectErr(
      await uc().handle({ name: 'Марина' }, asSystem, REQ),
      'UNAUTHORIZED',
    );

    expect(env.users.saved).toEqual([]);
  });
});
