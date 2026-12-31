import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import {
  OpenRoundUcDef,
  PolisErrors,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  StubFacade,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { polisOf, reviewDeps, roundIdsOf } from '../../peer-review.fixture';
import {
  delivered,
  MENTOR,
  membersOf,
  NOON,
  RECORD,
  STREAM,
  SUBJECT,
  silent,
} from '../round-mark.fixture';
import { OpenReviewRoundEr } from './open-review-round.er';

// Событие потока → круг. Исходы открытия — тесты `RoundOpening`, листы и срок —
// `ReviewRound`.

const completed = (outcome: 'advanced' | 'not_advanced' = 'advanced') =>
  delivered(
    StudentEvents.completed.make({
      ...{ studentId: RECORD, userId: SUBJECT, streamId: STREAM, outcome },
      moduleId: testUuid('модуль'),
    }),
  );
const abandoned = (who: 'self' | 'platform' = 'self') =>
  delivered(
    StudentEvents.abandoned.make({
      ...{ studentId: RECORD, userId: SUBJECT, streamId: STREAM, who },
      cause: who === 'self' ? 'voluntary' : 'inactivity',
    }),
  );

let ctx: ReturnType<typeof testAppContext>;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let streams: StubFacade<typeof StreamModuleDef>;

const asked = () => polis.received.map(({ input }) => input);
const warned = () => ctx.logs.filter(({ level }) => level === 'warn');
const make = () =>
  new OpenReviewRoundEr(
    reviewDeps({ app: ctx.app, facades: [polis, streams] }),
    PeerReviewModuleDef,
  );

beforeEach(() => {
  ctx = testAppContext({ at: NOON });
  polis = new StubFacade(QuestionnairesModuleDef).answer(OpenRoundUcDef, () =>
    ok({ opened: true }),
  );
  streams = new StubFacade(StreamModuleDef).answer(GetStreamMembersUcDef, () =>
    ok(membersOf('advanced')),
  );
});

describe('OpenReviewRoundEr', () => {
  it('закончил учёбу — круг «закончил» в полисе потока', async () => {
    expectOk(await make().handle(completed('not_advanced')));

    const { roundId } = roundIdsOf({
      ...{ scopeId: STREAM, subjectId: SUBJECT, fateKind: 'completed' },
    });
    expect(asked()).toMatchObject([
      {
        ...{ roundId, polisId: polisOf(STREAM) },
        occasion: { kind: 'study-ended', key: SUBJECT },
        refs: { mentorId: MENTOR, moduleOutcome: 'not_advanced' },
      },
    ]);
    expect(warned()).toEqual([]);
  });

  it.each([
    ['self', 'self'],
    ['platform', 'stopped'],
  ] as const)(
    'ушёл, решил %s — круг «ушёл», сказано как',
    async (who, leftBy) => {
      streams.answer(GetStreamMembersUcDef, () => ok(membersOf('abandoned')));

      expectOk(await make().handle(abandoned(who)));

      expect(asked()).toMatchObject([
        { occasion: { kind: 'study-left' }, refs: { leftBy } },
      ]);
    },
  );

  it('ушедший уже вернулся — круга нет, в журнале тихо', async () => {
    streams.answer(GetStreamMembersUcDef, () => ok(membersOf('active')));

    expectOk(await make().handle(abandoned()));

    expect(asked()).toEqual([]);
    expect(warned()).toEqual([]);
  });

  it('повтор вести просит тот же круг, а не второй', async () => {
    const er = make();
    await expectIdempotentReaction({
      event: completed(),
      deliver: (event) => er.handle(event),
      published: ctx.published,
      state: () => [...new Set(asked().map((it) => JSON.stringify(it)))],
    });
  });

  it.each([
    [
      'потока больше нет',
      () => streams.answer(GetStreamMembersUcDef, () => ok(undefined)),
    ],
    [
      'поток уже завершён',
      () => polis.answer(OpenRoundUcDef, () => PolisErrors.CLOSED.err()),
    ],
  ])(
    '%s — круга не будет: строка в журнале, повторов нет',
    async (_, refuse) => {
      refuse();

      expectOk(await make().handle(completed()));

      expect(warned()).toMatchObject([
        { meta: { scopeId: STREAM, subjectId: SUBJECT } },
      ]);
    },
  );

  it('polis молчит — отказ: весть повторят', async () => {
    polis.answer(OpenRoundUcDef, () => silent());

    expectErr(await make().handle(completed()), 'SERVICE_UNAVAILABLE');
  });
});
