import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectOk } from 'dmg-core/testing';
import { RegisterByTelegramUc } from './register-by-telegram.uc';
import {
  asSystem,
  makeEnv,
  REQ,
  T1,
  userState,
  viewOf,
} from './user-uc.fixture';

let env: ReturnType<typeof makeEnv>;
const uc = () => new RegisterByTelegramUc(env.deps, UserModuleDef);

beforeEach(() => {
  env = makeEnv();
});

describe('RegisterByTelegramUc', () => {
  it('новый человек: ник, время часов, запись сохранена', async () => {
    const res = await uc().handle(
      { telegramId: 777, name: 'Гость', nick: 'guest_nick' },
      asSystem,
      REQ,
    );

    const view = expectOk(res);
    expect(view).toEqual({
      uuid: view.uuid,
      name: 'Гость',
      telegramId: 777,
      nick: 'guest_nick',
      createdAt: T1,
    });
    expect(env.users.saved).toHaveLength(1);
    expect(env.stored(view.uuid)).toEqual({
      uuid: view.uuid,
      name: 'Гость',
      telegramId: 777,
      nick: 'guest_nick',
      createdAt: T1,
      updatedAt: T1,
      version: 0,
    });
  });

  it('номер занят — тот же человек с прежними именем и ником, записей нет', async () => {
    const known = userState({ telegramId: 555, nick: 'old_nick' });
    env.seed(known);

    const res = await uc().handle(
      { telegramId: 555, name: 'Другое имя', nick: 'new_nick' },
      asSystem,
      REQ,
    );

    expect(expectOk(res)).toEqual(viewOf(known));
    expect(env.stored(known.uuid)).toEqual(known);
    expect(env.users.saved).toEqual([]);
  });
});
