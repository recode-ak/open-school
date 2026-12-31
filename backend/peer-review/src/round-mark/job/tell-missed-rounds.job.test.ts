import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PeerReviewModuleDef,
  TellMissedRoundsJobDef,
} from '@o-scl/domain/peer-review';
import {
  GetRoundUcDef,
  ListRoundsUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import { type AnyUseCaseDef, type OutputOf, ok } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  StubFacade,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { closedRound, NIGHT, NOON, ROUND, silent } from '../round-mark.fixture';
import { RoundMarkRepoFake } from '../round-mark.repo.fake';
import { TellMissedRoundsJob } from './tell-missed-rounds.job';

// Круги, о конце которых весть не дошла: какие берём, что помним, чем кончается
// прогон, когда polis молчит. Кому что сказать — в тестах `ToldInRoundDqs`, живой
// polis и шина — в тестах сборки.

type Listed = OutputOf<typeof ListRoundsUcDef>['items'][number];

const DAY_MS = 86_400_000;
const PAGE = 50;
const [SECOND, THIRD] = [testUuid('второй круг'), testUuid('третий круг')];

const listed = (over: Partial<Listed> = {}): Listed => {
  const { sheets: _, answers: __, ...round } = closedRound();
  return { ...round, ...over };
};
const mark = (uuid: string, marks: object) => ({
  ...{ uuid, createdAt: 1, updatedAt: 1, version: 0 },
  ...marks,
});

let ctx: ReturnType<typeof testAppContext>;
let roundMarks: RoundMarkRepoFake;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let movedAt: number | undefined;
let rounds: Listed[];
let job: TellMissedRoundsJob;

const make = (at: number) => {
  ctx = testAppContext({ at });
  job = new TellMissedRoundsJob(
    reviewDeps({
      ...{ app: ctx.app, facades: [polis], roundMarks },
      roundsMovedAt: async () => movedAt,
    }),
    PeerReviewModuleDef,
  );
};

beforeEach(() => {
  roundMarks = new RoundMarkRepoFake();
  movedAt = undefined;
  rounds = [listed()];
  polis = new StubFacade(QuestionnairesModuleDef)
    .answer(ListRoundsUcDef, ({ offset = 0 }) => {
      const next = offset + PAGE;
      return ok({
        ...{ items: rounds.slice(offset, next), total: rounds.length },
        ...(next < rounds.length && { next }),
      });
    })
    .answer(GetRoundUcDef, ({ roundId }) => ok(closedRound({ roundId })));
  make(NOON);
});

const run = async () =>
  expectOk(await job.handle(Trace.forJob(TellMissedRoundsJobDef)));
const asked = (def: AnyUseCaseDef) =>
  polis.received.filter((call) => call.def === def);
const toldAbout = () =>
  ctx.published.map(({ payload }) => (payload as { roundId: string }).roundId);

describe('TellMissedRoundsJob', () => {
  it('закрыт, а не сказано — одно событие; второй прогон круг не читает', async () => {
    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(toldAbout()).toEqual([ROUND]);
    expect(asked(GetRoundUcDef)).toHaveLength(1);
  });

  it('берёт закрытые круги школы за неделю', async () => {
    await run();

    expect(asked(ListRoundsUcDef)[0]?.input).toEqual({
      ...{ app: 'open-school', open: false, limit: PAGE },
      ...{ closedAfter: NOON - 7 * DAY_MS, offset: 0 },
    });
  });

  it('напомнили о последнем дне, а о конце нет — говорит', async () => {
    roundMarks.seed(mark(ROUND, { remindedAt: 1 }));

    expect(await run()).toEqual({ processed: 1, failed: 0 });
  });

  it('ночью — только отметка; утром её доскажет `tellNightRounds`', async () => {
    make(NIGHT);

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(ctx.published).toEqual([]);
    expect(await roundMarks.findUntold()).toHaveLength(1);
  });

  it('чужой повод и перенесённый круг не читает и не отмечает', async () => {
    movedAt = NOON - DAY_MS;
    const { occasion } = listed();
    rounds = [
      listed({ openedAt: movedAt, occasion: { ...occasion, kind: 'wish' } }),
      listed({ roundId: SECOND, openedAt: movedAt - 1 }),
    ];

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(asked(GetRoundUcDef)).toEqual([]);
    expect(await roundMarks.findUntold()).toEqual([]);
  });

  it('в списке признака переноса нет, а в самом круге есть — ни слова, ни отметки', async () => {
    polis.answer(GetRoundUcDef, ({ roundId }) =>
      ok(closedRound({ roundId, imported: true })),
    );

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(ctx.published).toEqual([]);
    expect(await roundMarks.findById(ROUND)).toBeUndefined();
  });

  it('миг переноса не узнать — прогон с отказом, polis не спрашивают, никому ни слова', async () => {
    job = new TellMissedRoundsJob(
      reviewDeps({
        ...{ app: ctx.app, facades: [polis], roundMarks },
        roundsMovedAt: () => Promise.reject(new Error('отметки нет')),
      }),
      PeerReviewModuleDef,
    );

    expectErr(
      await job.handle(Trace.forJob(TellMissedRoundsJobDef)),
      'SERVER_INTERNAL',
    );

    expect(ctx.published).toEqual([]);
    expect(polis.received).toEqual([]);
  });

  it('закрытых больше страницы — сказано о каждом', async () => {
    rounds = Array.from({ length: PAGE + 1 }, (_, i) =>
      listed({ roundId: testUuid(`круг ${i}`) }),
    );

    expect(await run()).toEqual({ processed: PAGE + 1, failed: 0 });
  });

  it('список прочитать не вышло — прогон с отказом: сверку повторят', async () => {
    polis.answer(ListRoundsUcDef, silent);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
  });

  it('polis замолчал на второй странице — ни о ком не говорит, прогон с отказом', async () => {
    rounds = Array.from({ length: PAGE + 1 }, (_, i) =>
      listed({ roundId: testUuid(`круг ${i}`) }),
    );
    polis.answer(ListRoundsUcDef, ({ offset }) =>
      offset === 0
        ? ok({ items: rounds.slice(0, PAGE), total: PAGE + 1, next: PAGE })
        : silent(),
    );

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(ctx.published).toEqual([]);
  });

  it('polis замолчал на втором круге — первый сказан, следующий прогон говорит об остальных', async () => {
    rounds = [
      listed(),
      listed({ roundId: SECOND }),
      listed({ roundId: THIRD }),
    ];
    let isDown = true;
    polis.answer(GetRoundUcDef, ({ roundId }) =>
      isDown && roundId === SECOND ? silent() : ok(closedRound({ roundId })),
    );

    expect(await run()).toEqual({ processed: 1, failed: 1 });
    isDown = false;
    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(toldAbout().toSorted()).toEqual([ROUND, SECOND, THIRD].toSorted());
  });
});
