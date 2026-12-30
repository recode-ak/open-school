import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CloseRoundUcDef,
  GetRoundUcDef,
  ListRoundProgressUcDef,
  ListRoundsUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import {
  type IsMovedRound,
  SyncCourseRoundsJobDef,
  WishModuleDef,
} from '@o-scl/domain/wish';
import { ok } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import {
  COURSE,
  CourseAnketaWorld,
  DAY,
  NOW,
  OPENED,
  PERSON,
  progress,
  ROUND,
  round,
  SILENT,
  wish,
} from '../course-anketa.fixture';
import { SyncCourseRoundsJob } from './sync-course-rounds.job';

const HOUR = DAY / 24;
const OTHER = testUuid('другой круг');
let world: CourseAnketaWorld;
let items: ReturnType<typeof progress>[];

beforeEach(() => {
  world = new CourseAnketaWorld();
  items = [];
  world.polis
    .answer(ListRoundProgressUcDef, () => ok({ items }))
    .answer(CloseRoundUcDef, () => ok({ closed: true }));
});

const run = async (isMovedRound: IsMovedRound = () => false) => {
  const deps = world.deps({ isMovedRound });
  const job = new SyncCourseRoundsJob(deps, WishModuleDef);
  return expectOk(await job.handle(Trace.forJob(SyncCourseRoundsJobDef)));
};
const closedRounds = () =>
  world.polis.received
    .filter(({ def }) => def.name === CloseRoundUcDef.name)
    .map(({ input }) => input);

describe('SyncCourseRoundsJob: круг без желания', () => {
  it('старше часа — закрыт, причина без лиц', async () => {
    items = [progress()];

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(closedRounds()).toEqual([
      { roundId: ROUND, reason: 'Анкета не понадобилась' },
    ]);
  });

  it('желание ждёт — не тронут, записан в нём круг или нет', async () => {
    items = [progress()];
    for (const roundId of [ROUND, undefined]) {
      world.wishes.seed(wish('pending', { roundId }));
      expect(await run()).toEqual({ processed: 0, failed: 0 });
    }

    expect(closedRounds()).toEqual([]);
  });

  it('желание ждёт другой круг — этот лишний', async () => {
    world.wishes.seed(wish('pending', { roundId: OTHER }));
    items = [progress(), progress({ roundId: OTHER })];
    await run();

    expect(closedRounds()).toMatchObject([{ roundId: ROUND }]);
  });

  it('желание записалось, пока шла очередь, — круг цел', async () => {
    items = [progress()];
    const { findAllByKind } = world.wishes;
    world.wishes.findAllByKind = async (kind) => {
      const before = await findAllByKind(kind);
      world.wishes.seed(wish('pending', { roundId: ROUND }));
      return before;
    };
    await run();

    expect(closedRounds()).toEqual([]);
  });

  it('моложе часа — желание ещё пишется; перенесённый — не трогаем', async () => {
    items = [progress({ openedAt: NOW - HOUR + 1 })];
    await run();
    items = [progress()];
    await run(({ roundId }) => roundId === ROUND);

    expect(closedRounds()).toEqual([]);
  });
});

describe('SyncCourseRoundsJob: весть о конце не дошла', () => {
  beforeEach(() => {
    world.wishes.seed(wish('pending', { roundId: ROUND }));
  });

  it.each([
    ['all', 'confirmed'],
    ['app', 'abandoned'],
  ] as const)('круг кончился, by: %s — желание %s', async (by, status) => {
    world.polis.answer(GetRoundUcDef, () => ok(round({ by, at: NOW })));

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(await world.statuses()).toEqual([status]);
  });

  it('круг открылся после списка — желание ждёт', async () => {
    world.polis.answer(GetRoundUcDef, () => ok(round()));
    await run();

    expect(await world.statuses()).toEqual(['pending']);
  });

  it('круга в polis нет — сбой одной записи, остальные решены', async () => {
    world.wishes.seed(
      wish('pending', { uuid: OTHER, roundId: OTHER, userId: OTHER }),
      wish('pending', { roundId: ROUND }),
    );
    world.polis.answer(GetRoundUcDef, ({ roundId }) =>
      roundId === OTHER
        ? RoundErrors.NOT_FOUND.err({ roundId })
        : ok(round({ by: 'all', at: NOW })),
    );

    expect(await run()).toEqual({ processed: 1, failed: 1 });
    expect(await world.statuses()).toEqual(['confirmed']);
  });

  it('polis замолчал посреди прогона — остальным не звонит, прогон не чист', async () => {
    world.wishes.seed(
      wish('pending', { roundId: ROUND }),
      wish('pending', { uuid: OTHER, roundId: OTHER }),
    );
    world.polis.answer(GetRoundUcDef, SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(world.asked()).toEqual(['listRoundProgress', 'getRound']);
    expect(world.ctx.logs).toHaveLength(1);
  });

  it('polis молчит сразу — ничего не меняет, но прогон не чист: сверка повторит', async () => {
    world.polis.answer(ListRoundProgressUcDef, SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(await world.statuses()).toEqual(['pending']);
  });
});

describe('SyncCourseRoundsJob: весть не дошла, а круг в желании не записан', () => {
  /** Кончившиеся круги человека, новые сверху. */
  const ended = (...roundIds: string[]) =>
    world.polis.answer(ListRoundsUcDef, () =>
      ok({
        items: roundIds.map((roundId) => ({
          ...{ ...progress({ roundId }), app: 'open-school' },
          ...{ asked: 1, answered: 1, closed: { by: 'all' as const, at: NOW } },
        })),
        total: roundIds.length,
      }),
    );
  beforeEach(() => {
    world.wishes.seed(wish('pending'));
  });

  it.each([
    ['all', 'confirmed'],
    ['app', 'abandoned'],
  ] as const)('круг кончился, by: %s — желание %s', async (by, status) => {
    ended(ROUND, OTHER);
    world.polis.answer(GetRoundUcDef, ({ roundId }) =>
      roundId === ROUND
        ? ok(round({ by, at: NOW }))
        : RoundErrors.NOT_FOUND.err({ roundId }),
    );

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(await world.statuses()).toEqual([status]);
    expect(world.polis.received[1]?.input).toMatchObject({
      ...{ app: 'open-school', askedPersonId: PERSON, open: false },
      ...{ kind: 'course-wish', keys: [COURSE], closedAfter: OPENED - 1 },
    });
  });

  it('круг ещё открыт — о кончившихся не спрашивает', async () => {
    items = [progress()];
    await run();

    expect(world.asked()).toEqual(['listRoundProgress']);
  });

  it('кончившихся нет — желание ждёт', async () => {
    ended();

    expect(await run()).toMatchObject({ failed: 0 });
    expect(await world.statuses()).toEqual(['pending']);
  });
});
