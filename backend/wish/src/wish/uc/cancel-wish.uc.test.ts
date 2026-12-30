import { beforeEach, describe, expect, it } from 'bun:test';
import {
  WishModuleDef,
  type WishState,
  type WishStatus,
  type WishTargetVo,
} from '@o-scl/domain/wish';
import { type Identified, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  TEST_TRACE,
  testAppContext,
} from 'dmg-core/testing';
import { wishDeps } from '../../wish.fixture';
import { WishRepoFake } from '../wish.repo.fake';
import { CancelWishUc } from './cancel-wish.uc';

// «Чужое желание» — отказ Policy: репозиторий искал бы по субъекту и его не
// нашёл, поэтому чужое желание подсовывается подменой поиска.

const courseId = '22222222-2222-4222-8222-222222222222';
const courseTarget: WishTargetVo = { kind: 'course', courseId };

const ACTOR_ID = crypto.randomUUID();
const ACTOR: Identified = { uuid: ACTOR_ID };
const asActor = new UserCaller<Identified>(ACTOR);

let wishes: WishRepoFake;
let seeded: WishState;

beforeEach(() => {
  wishes = new WishRepoFake();
  wishes.findAllByUserAndTarget = async () => [];
});

function makeUc() {
  const { app } = testAppContext();
  return new CancelWishUc(
    wishDeps({ app, facades: new ModuleFacades(), wishes }),
    WishModuleDef,
  );
}

/** Желание в памяти (по умолчанию — актора на курс); выборка по цели отдаёт именно его. */
function seed(
  status: WishStatus,
  target: WishTargetVo = courseTarget,
  userId: string = ACTOR_ID,
): void {
  const at = Date.UTC(2026, 0, 1, 10);
  const state: WishState = {
    uuid: crypto.randomUUID(),
    userId,
    target,
    status,
    createdAt: at,
    updatedAt: at,
    version: 0,
  };
  wishes.seed(state);
  wishes.findAllByUserAndTarget = async () => [
    wishes.restoredOrThrow(state.uuid),
  ];
  seeded = state;
}

/** Статус посеянного желания — то, что реально записано. */
function statuses() {
  return [wishes.restoredOrThrow(seeded.uuid).snapshot().status];
}

describe('CancelWishUc', () => {
  // Перечень отменяемых статусов — `from` перехода `cancel` в Def.
  it('отменяет желание на курс', async () => {
    seed('expressed');

    expect(
      expectOk(await makeUc().handle(courseTarget, asActor, TEST_TRACE)),
    ).toEqual({});

    expect(statuses()).toEqual(['cancelled']);
  });

  it('желание в статусе pending — WISH_NOT_FOUND, статус не меняется', async () => {
    seed('pending');

    const res = await makeUc().handle(courseTarget, asActor, TEST_TRACE);

    expect(expectErr(res, 'WISH_NOT_FOUND').payload).toEqual({
      userId: ACTOR_ID,
      courseId,
    });
    expect(statuses()).toEqual(['pending']);
  });

  it('желания нет — WISH_NOT_FOUND с целью, ничего не записано', async () => {
    const res = await makeUc().handle(courseTarget, asActor, TEST_TRACE);

    expect(expectErr(res, 'WISH_NOT_FOUND').payload).toEqual({
      userId: ACTOR_ID,
      courseId,
    });
    expect(wishes.saved).toEqual([]);
  });

  it('чужое желание — отказ Policy: ACCESS_DENIED, ничего не сохранено', async () => {
    const authorId = crypto.randomUUID();
    seed('expressed', courseTarget, authorId);

    const res = await makeUc().handle(courseTarget, asActor, TEST_TRACE);

    const error = expectErr(res, 'ACCESS_DENIED');
    expect(error.payload).toMatchObject({ rule: 'isAuthor' });
    expect(wishes.saved).toEqual([]);
    expect(statuses()).toEqual(['expressed']);
  });
});
