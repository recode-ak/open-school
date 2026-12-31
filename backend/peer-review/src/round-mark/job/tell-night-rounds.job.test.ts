import { beforeEach, describe, expect, it } from 'bun:test';
import {
  PeerReviewModuleDef,
  type RoundMarkState,
  TellNightRoundsJobDef,
} from '@o-scl/domain/peer-review';
import {
  GetRoundUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import { ok } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import {
  expectOk,
  StubFacade,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import {
  closedRound,
  NIGHT,
  NOON,
  ROUND,
  SUBJECT,
} from '../round-mark.fixture';
import { RoundMarkRepoFake } from '../round-mark.repo.fake';
import { TellNightRoundsJob } from './tell-night-rounds.job';

// Круги, о которых ночью промолчали: утром — один раз. Кому что сказать — в тестах
// `ToldInRoundDqs`, ночь самой вести — в тестах реакции.

const HOUR_MS = 3_600_000;
const OPEN = testUuid('ещё открыт');
const untold = (uuid: string, remindedAt?: number) => ({
  ...{ uuid, createdAt: NIGHT, updatedAt: NIGHT, version: 0 },
  ...(remindedAt !== undefined && { remindedAt }),
});

let ctx: ReturnType<typeof testAppContext>;
let roundMarks: RoundMarkRepoFake;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let movedAt: number | undefined;

beforeEach(() => {
  ctx = testAppContext({ at: NOON });
  roundMarks = new RoundMarkRepoFake();
  movedAt = undefined;
  polis = new StubFacade(QuestionnairesModuleDef).answer(
    GetRoundUcDef,
    ({ roundId }) =>
      ok(
        closedRound({
          roundId,
          ...(roundId === OPEN && { closed: undefined, answers: undefined }),
        }),
      ),
  );
});

const run = async () =>
  expectOk(
    await new TellNightRoundsJob(
      reviewDeps({
        ...{ app: ctx.app, facades: [polis], roundMarks },
        roundsMovedAt: async () => movedAt,
      }),
      PeerReviewModuleDef,
    ).handle(Trace.forJob(TellNightRoundsJobDef)),
  );

describe('TellNightRoundsJob', () => {
  it('утром — событие о человеке; второй прогон polis не спрашивает', async () => {
    roundMarks.seed(untold(ROUND));

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(ctx.published).toMatchObject([
      {
        name: 'peer-review.round-mark.told',
        payload: { roundId: ROUND, recipientId: SUBJECT },
      },
    ]);
    const asked = polis.received.length;
    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(polis.received).toHaveLength(asked);
    expect(ctx.published).toHaveLength(1);
  });

  it('ночью — ничего, и polis не спрашивают', async () => {
    ctx = testAppContext({ at: NIGHT });
    roundMarks.seed(untold(ROUND));

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(polis.received).toEqual([]);
    expect(ctx.published).toEqual([]);
  });

  it('21:00 настало посреди прогона — не пишет и не спрашивает дальше', async () => {
    const at = NIGHT - 2.5 * HOUR_MS - 1;
    ctx = testAppContext({ at });
    roundMarks.seed(untold(ROUND), untold(OPEN));
    polis.answer(GetRoundUcDef, ({ roundId }) => {
      ctx.setNow(at + 1);
      return ok(closedRound({ roundId }));
    });

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(polis.received).toHaveLength(1);
    expect(ctx.published).toEqual([]);
    expect(await roundMarks.findUntold()).toHaveLength(2);
  });

  it('о перенесённом круге не говорит', async () => {
    movedAt = closedRound().openedAt + 1;
    roundMarks.seed(untold(ROUND));

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(ctx.published).toEqual([]);
  });

  it('о круге напоминали, а он открыт — ждём; о соседнем закрытом сказано', async () => {
    roundMarks.seed(untold(OPEN, NOON - 1), untold(ROUND, NOON - 1));

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(ctx.published).toMatchObject([{ payload: { roundId: ROUND } }]);
    expect(await roundMarks.findUntold()).toHaveLength(1);
  });

  const waiting: RoundMarkState['waiting'] = [
    {
      ...{ kind: 'own_word', recipientId: testUuid('автор') },
      ...{ personId: SUBJECT, streamId: testUuid('поток') },
    },
  ];
  const OWN_WORD = { name: 'peer-review.round-mark.ownWord' };

  it('ночью дописали своё, о круге сказано давно — утром событие, одно, и polis не нужен', async () => {
    roundMarks.seed({ ...untold(ROUND), toldAt: 2, waiting });

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(ctx.published).toMatchObject([OWN_WORD]);
    expect(polis.received).toEqual([]);
  });

  it('и закрылся ночью, и дописали ночью — сначала «сказали», потом «дописал»', async () => {
    roundMarks.seed({ ...untold(ROUND), waiting });

    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(ctx.published).toMatchObject([
      { name: 'peer-review.round-mark.told' },
      OWN_WORD,
    ]);
  });

  it('21:00 настало, пока говорили о закрытом круге, — о дописанном скажет утро', async () => {
    const at = NIGHT - 2.5 * HOUR_MS - 1;
    ctx = testAppContext({ at });
    roundMarks.seed(untold(OPEN), { ...untold(ROUND), toldAt: 2, waiting });
    polis.answer(GetRoundUcDef, ({ roundId }) => {
      ctx.setNow(at + 1);
      return ok(closedRound({ roundId }));
    });

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(ctx.published).toEqual([]);
    expect(await roundMarks.findWaiting()).toHaveLength(1);
  });

  it('слово сняли, пока до него дошла очередь, — о нём не говорит', async () => {
    const mark = { ...untold(ROUND), toldAt: 2 };
    roundMarks.seed({ ...mark, waiting });
    const listed = await roundMarks.findWaiting();
    roundMarks.findWaiting = async () => {
      roundMarks.seed({ ...mark, version: 1 });
      return listed;
    };

    expect(await run()).toMatchObject({ failed: 0 });

    expect(ctx.published).toEqual([]);
  });

  it('ночь ещё идёт — ждёт', async () => {
    ctx = testAppContext({ at: NIGHT });
    roundMarks.seed({ ...untold(ROUND), toldAt: 2, waiting });

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(ctx.published).toEqual([]);
  });
});
