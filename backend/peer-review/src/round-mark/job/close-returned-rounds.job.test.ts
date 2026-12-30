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
import { streamMembersOf } from '@o-scl/domain/stream/testing';
import { CoreErrors, ok } from 'dmg-core';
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
  STREAM,
  SUBJECT,
  silent,
} from '../round-mark.fixture';
import { CloseReturnedRoundsJob } from './close-returned-rounds.job';

// Круг «ушёл» против состава потока. Вернулся ли — `StudentFateDqs`, исходы
// закрытия — `RoundClosing`.

const SECOND = testUuid('второй круг');
const OTHER_STREAM = testUuid('другой поток');

const broken = () => CoreErrors.SERVER_INTERNAL.err();

let ctx: ReturnType<typeof testAppContext>;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let streams: StubFacade<typeof StreamModuleDef>;
let movedAt: number | undefined;
let paused: number;

const open = (...items: ReturnType<typeof openRound>[]) =>
  polis.answer(ListRoundProgressUcDef, () => ok({ items }));
type Status = FateMembers['students'][number]['status'];
const membersOf = (status: Status) =>
  streamMembersOf({
    mentorId: MENTOR,
    students: [
      {
        ...{ studentId: testUuid('запись'), userId: SUBJECT, status },
        ...{ neverStarted: false, inProgress: status === 'active' },
      },
    ],
  });
const now = (status: Status) =>
  streams.answer(GetStreamMembersUcDef, () => ok(membersOf(status)));
/** Круг другого потока о том же студенте. */
const elsewhere = () =>
  leftRound({
    roundId: SECOND,
    refs: { ...leftRound().refs, streamId: OTHER_STREAM },
  });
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

  it('вернулся в один поток из двух — закрыт только его круг', async () => {
    open(elsewhere(), leftRound());
    streams.answer(GetStreamMembersUcDef, ({ streamId }) =>
      ok(membersOf(streamId === STREAM ? 'active' : 'abandoned')),
    );

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(closed()).toMatchObject([{ roundId: ROUND }]);
  });

  it('круг кончился раньше — закрытым не считает', async () => {
    polis.answer(CloseRoundUcDef, () => ok({ closed: false }));

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(closed()).toHaveLength(1);
  });

  it.each([
    ['закрыть', () => polis.answer(CloseRoundUcDef, () => broken())],
    ['закрыть: молчит', () => polis.answer(CloseRoundUcDef, () => silent())],
    ['прочитать круги', () => polis.answer(ListRoundProgressUcDef, broken)],
  ])('не вышло %s — это сбой', async (_, refuse) => {
    refuse();

    expect(await run()).toEqual({ processed: 0, failed: 1 });
  });

  it('состав не прочитать — сбой; следующий круг потока спрашивает снова', async () => {
    open(leftRound(), leftRound({ roundId: SECOND }));
    let asked = 0;
    streams.answer(GetStreamMembersUcDef, () =>
      asked++ === 0 ? broken() : ok(membersOf('active')),
    );

    expect(await run()).toEqual({ processed: 1, failed: 1 });

    expect(closed()).toMatchObject([{ roundId: SECOND }]);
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
