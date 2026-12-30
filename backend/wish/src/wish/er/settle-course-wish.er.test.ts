import { beforeEach, describe, expect, it } from 'bun:test';
import {
  GetRoundUcDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish';
import { CoreErrors, ok } from 'dmg-core';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  testUuid,
} from 'dmg-core/testing';
import {
  CourseAnketaWorld,
  NOW,
  ROUND,
  round,
  SILENT,
  wish,
} from '../course-anketa.fixture';
import { SettleCourseWishEr } from './settle-course-wish.er';

// Чем кончился круг — в тестах `CourseRoundDqs`, чьё желание — в тестах
// `WishAr.awaitsRound`; здесь — весь путь вести и что она не трогает.

let world: CourseAnketaWorld;

beforeEach(() => {
  world = new CourseAnketaWorld();
  world.wishes.seed(wish('pending', { roundId: ROUND }));
});

const ends = (by: 'all' | 'app') =>
  world.polis.answer(GetRoundUcDef, () => ok(round({ by, at: NOW })));
const closed = (app = 'open-school') => ({
  ...RoundNoticeEvents.closed.make({
    ...{ app, roundId: ROUND, polisId: testUuid('polis') },
  }),
  ...{ eventId: crypto.randomUUID(), occurredAt: NOW, aggregateId: ROUND },
  cause: { kind: 'request' as const, requestId: 'r-1' },
  correlationId: 'c-1',
});
const er = () => new SettleCourseWishEr(world.deps(), WishModuleDef);

describe('SettleCourseWishEr', () => {
  it('анкету закончили — желание подтверждено, повтор вести ничего не меняет', async () => {
    ends('all');
    const reaction = er();

    await expectIdempotentReaction({
      event: closed(),
      deliver: (event) => reaction.handle(event),
      published: world.ctx.published,
      state: () => structuredClone(world.wishes.saved),
    });
    expect(await world.statuses()).toEqual(['confirmed']);
    expect(world.events()).toMatchObject([{ name: WishEvents.confirmed.name }]);
    expect(world.taskTurns.taken).toContain(COURSE_ROUND_TURN);
  });

  it('анкету прервали — желание снято', async () => {
    ends('app');
    expectOk(await er().handle(closed()));

    expect(await world.statuses()).toEqual(['abandoned']);
  });

  it('круг прошлой попытки — желание ждёт свой', async () => {
    world.wishes.seed(wish('pending', { roundId: testUuid('новый круг') }));
    ends('all');
    expectOk(await er().handle(closed()));

    expect(await world.statuses()).toEqual(['pending']);
  });

  it('весть чужому приложению — круг не читают', async () => {
    expectOk(await er().handle(closed('hub')));

    expect(world.asked()).toEqual([]);
  });

  it('polis молчит — отказ наружу: весть доставят ещё раз', async () => {
    world.polis.answer(GetRoundUcDef, SILENT);

    expectErr(await er().handle(closed()), CoreErrors.SERVICE_UNAVAILABLE.code);
    expect(await world.statuses()).toEqual(['pending']);
  });
});
