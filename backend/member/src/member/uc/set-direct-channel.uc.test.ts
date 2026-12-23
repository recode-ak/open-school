import { beforeEach, describe, expect, it } from 'bun:test';
import { MemberModuleDef } from '@o-scl/domain/member';
import { expectOk } from 'dmg-core/testing';
import {
  asPerson,
  makeEnv,
  memberState,
  PERSON_ID,
  REQ,
  T1,
} from './member-uc.fixture';
import { SetDirectChannelUc } from './set-direct-channel.uc';

let env: ReturnType<typeof makeEnv>;
const set = (directChannel: 'open' | 'blocked') =>
  new SetDirectChannelUc(env.deps, MemberModuleDef).handle(
    { directChannel },
    asPerson,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('SetDirectChannelUc', () => {
  it('записи нет — заводит её вызвавшему: личка записана, ролей нет', async () => {
    expect(expectOk(await set('blocked'))).toEqual({});

    expect(env.stored(PERSON_ID)).toMatchObject({
      uuid: PERSON_ID,
      roles: [],
      directChannel: 'blocked',
      createdAt: T1,
    });
  });

  it('запись есть — меняется личка, роли целы', async () => {
    env.members.seed(memberState({ roles: ['AUTHOR'], directChannel: 'open' }));

    expectOk(await set('blocked'));

    expect(env.stored(PERSON_ID)).toEqual(
      memberState({
        roles: ['AUTHOR'],
        directChannel: 'blocked',
        updatedAt: T1,
        version: 1,
      }),
    );
  });

  it('тот же признак — записи нет', async () => {
    env.members.seed(memberState({ directChannel: 'blocked' }));

    expectOk(await set('blocked'));

    expect(env.members.saved).toEqual([]);
  });
});
