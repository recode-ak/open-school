import { beforeEach, describe, expect, it } from 'bun:test';
import { WishModuleDef, type WishState } from '@o-scl/domain/wish';
import { type Identified, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectOk, TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { wishDeps } from '../../wish.fixture';
import { WishRepoFake } from '../wish.repo.fake';
import { ListUserWishesUc } from './list-user-wishes.uc';

const ACTOR_ID = crypto.randomUUID();
const ACTOR: Identified = { uuid: ACTOR_ID };
const asActor = new UserCaller<Identified>(ACTOR);

let wishes: WishRepoFake;

beforeEach(() => {
  wishes = new WishRepoFake();
});

function makeUc() {
  const { app } = testAppContext();
  return new ListUserWishesUc(
    wishDeps({ app, facades: new ModuleFacades(), wishes }),
    WishModuleDef,
  );
}

function makeWish(overrides: Partial<WishState> = {}): WishState {
  const at = Date.UTC(2026, 0, 1, 10);
  return {
    uuid: crypto.randomUUID(),
    userId: ACTOR_ID,
    target: { kind: 'course', courseId: crypto.randomUUID() },
    status: 'expressed',
    createdAt: at,
    updatedAt: at,
    version: 0,
    ...overrides,
  };
}

describe('ListUserWishesUc', () => {
  it('возвращает все желания пользователя (батч для каталога курсов)', async () => {
    const all = [
      makeWish(),
      makeWish({ status: 'confirmed' }),
      makeWish({ target: { kind: 'module', moduleId: crypto.randomUUID() } }),
    ];
    wishes.seed(...all);

    const res = expectOk(await makeUc().handle({}, asActor, TEST_TRACE));

    expect(res).toEqual(all);
  });
});
