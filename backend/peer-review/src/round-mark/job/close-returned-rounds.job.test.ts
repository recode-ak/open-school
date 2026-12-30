import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CloseReturnedRoundsJobDef,
  type FateMembers,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import {
  CloseRoundUcDef,
  ListRoundProgressUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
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
  leftRound,
  MENTOR,
  openRound,
  ROUND,
  SUBJECT,
} from '../round-mark.fixture';
import { CloseReturnedRoundsJob } from './close-returned-rounds.job';

// Круг «ушёл» против состава потока. Вернулся ли — `StudentFateDqs`, исходы
// закрытия — `RoundClosing`.

const SECOND = testUuid('второй круг');

let ctx: ReturnType<typeof testAppContext>;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let streams: StubFacade<typeof StreamModuleDef>;
let movedAt: number | undefined;
let paused: number;

const open = (...items: ReturnType<typeof openRound>[]) =>
  polis.answer(ListRoundProgressUcDef, () => ok({ items }));
const now = (status: FateMembers['students'][number]['status']) =>
  streams.answer(GetStreamMembersUcDef, () =>
    ok({
      mentorId: MENTOR,
      students: [
        {
          ...{ studentId: testUuid('запись'), userId: SUBJECT, status },
          ...{ neverStarted: false, inProgress: status === 'active' },
        },
      ],
    }),
  );
const closed = () =>
  polis.received
    .filter(({ def }) => def === CloseRoundUcDef)
    .map(({ input }) => input);

beforeEach(() => {
  ctx = testAppContext();
  polis = new StubFacade(QuestionnairesModuleDef).answer(CloseRoundUcDef, () =>
    ok({ closed: true }),
  );
  streams = new StubFacade(StreamModuleDef);
  movedAt = undefined;
  paused = 0;
  open(leftRound());
  now('active');
});

const run = async () =>
  expectOk(
    await new CloseReturnedRoundsJob(
      reviewDeps({
        ...{ app: ctx.app, facades: [polis, streams] },
        roundsMovedAt: () => movedAt,
        pause: async () => {
          paused++;
        },
      }),
      PeerReviewModuleDef,
    ).handle(Trace.forJob(CloseReturnedRoundsJobDef)),
  );

describe('CloseReturnedRoundsJob', () => {
  it('студент снова учится — круг закрыт, причина видна людям', async () => {
    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(closed()).toEqual([
      { roundId: ROUND, reason: 'Студент вернулся к учёбе' },
    ]);
  });

  it('кругов несколько — состав потока один, между закрытиями передышка', async () => {
    open(leftRound(), leftRound({ roundId: SECOND }));

    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(streams.received).toHaveLength(1);
    expect(paused).toBe(1);
  });

  it('ушёл и не вернулся — круг открыт', async () => {
    now('abandoned');

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(closed()).toEqual([]);
  });

  it('потока больше нет — круг открыт', async () => {
    streams.answer(GetStreamMembersUcDef, () => ok(undefined));

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(closed()).toEqual([]);
  });

  it('закончил учёбу — круг не об уходе, состав не спрашивают', async () => {
    open(openRound());

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(streams.received).toEqual([]);
  });

  it('перенесённый круг не закрывает', async () => {
    movedAt = leftRound().openedAt + 1;

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(closed()).toEqual([]);
  });
});
