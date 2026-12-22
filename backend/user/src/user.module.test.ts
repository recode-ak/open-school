import { beforeEach, describe, expect, it } from 'bun:test';
import { RegisterByTelegramUcDef } from '@o-scl/domain/user/contract';
import { type AppContext, ModuleFacades } from 'dmg-core/app';
import {
  expectOk,
  testAppContext,
  testTrace,
  useTempDir,
} from 'dmg-core/testing';
import { UserJsonRepo } from './infra/user.json-repo';
import { asSystem } from './user/uc/user-uc.fixture';
import { createUserModule } from './user.module';

// Smoke сборки: у модуля нет ER и Job — одна команда через `dispatch` до
// настоящего json-репозитория. Сценарии UC — в `*.uc.test.ts`.

let app: AppContext;
beforeEach(() => {
  app = testAppContext().app;
});

describe('createUserModule', () => {
  const dir = useTempDir('user-module-');

  it('smoke: registerByTelegram доходит до json-репозитория', async () => {
    const repo = new UserJsonRepo(dir().file('users.json'));
    const module = createUserModule({
      app,
      facades: new ModuleFacades(),
      users: repo,
    });

    const registered = expectOk(
      await module.dispatch(
        RegisterByTelegramUcDef.command({ telegramId: 501, name: 'Новичок' }),
        asSystem,
        testTrace(),
      ),
    );

    expect(registered.roles).toEqual(['GUEST']);
    expect((await repo.findByTelegramId(501))?.snapshot()).toMatchObject({
      uuid: registered.uuid,
      name: 'Новичок',
    });
  });

  it('registerByTelegram с одним номером дважды разом — в файле одна запись', async () => {
    const repo = new UserJsonRepo(dir().file('users.json'));
    const module = createUserModule({
      app,
      facades: new ModuleFacades(),
      users: repo,
    });
    const register = () =>
      module.dispatch(
        RegisterByTelegramUcDef.command({ telegramId: 501, name: 'Новичок' }),
        asSystem,
        testTrace(),
      );

    await Promise.all([register(), register()]);

    expect(await repo.findAll({ telegramId: 501 })).toHaveLength(1);
  });
});
