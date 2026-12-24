import { beforeEach, describe, expect, it } from 'bun:test';
import {
  RevokeRoleUcDef,
  SetDirectChannelUcDef,
} from '@o-scl/domain/member/contract';
import { expectErr, expectOk, testTrace, useTempDir } from 'dmg-core/testing';
import { MemberJsonRepo } from './infra/member.json-repo';
import {
  asModerator,
  asPerson,
  makeEnv,
  PERSON_ID,
} from './member/uc/member-uc.fixture';
import { createMemberModule } from './member.module';

// Smoke сборки: у модуля нет ER и Job — команды через `dispatch` до
// настоящего json-репозитория. Сценарии UC — в `*.uc.test.ts`.

describe('createMemberModule', () => {
  const dir = useTempDir('member-module-');
  let repo: MemberJsonRepo;
  let module: ReturnType<typeof createMemberModule>;

  beforeEach(async () => {
    await Bun.write(dir().file('members.json'), '[]');
    repo = new MemberJsonRepo(dir().file('members.json'));
    module = createMemberModule({ ...makeEnv().deps, members: repo });
  });

  const set = (directChannel: 'open' | 'blocked') =>
    module.dispatch(
      SetDirectChannelUcDef.command({ directChannel }),
      asPerson,
      testTrace(),
    );

  it('smoke: setDirectChannel доходит до json-репозитория', async () => {
    expectOk(await set('blocked'));

    expect((await repo.findById(PERSON_ID))?.view()).toEqual({
      uuid: PERSON_ID,
      roles: [],
      directChannel: 'blocked',
    });
  });

  it('снятие роли без записи участника — запись не заводится', async () => {
    expectOk(
      await module.dispatch(
        RevokeRoleUcDef.command({ userId: PERSON_ID, role: 'AUTHOR' }),
        asModerator,
        testTrace(),
      ),
    );

    expect(await Bun.file(dir().file('members.json')).text()).toBe('[]');
  });

  // Кто из двух успеет первым, не задано: файл пишется на диск
  it('две первые записи человека разом — одна записана, другая VERSION_CONFLICT', async () => {
    const [open, blocked] = await Promise.all([set('open'), set('blocked')]);

    expectErr(open.ok ? blocked : open, 'VERSION_CONFLICT');
    expectOk(open.ok ? open : blocked);
    expect((await repo.findById(PERSON_ID))?.view().directChannel).toBe(
      open.ok ? 'open' : 'blocked',
    );
  });
});
