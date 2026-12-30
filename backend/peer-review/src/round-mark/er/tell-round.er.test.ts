import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import {
  GetRoundUcDef,
  QuestionnairesModuleDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import { CoreErrors, type OutputOf, ok } from 'dmg-core';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  StubFacade,
  TEST_NOW,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import { RoundMarkRepoFake } from '../round-mark.repo.fake';
import { TellRoundEr } from './tell-round.er';

// Реакция на весть «круг закрыт»: чей круг, прочесть, отметить. Кому что сказать —
// в тестах `ToldInRoundDqs`, путь через шину — в тестах сборки.

type Round = OutputOf<typeof GetRoundUcDef>;

const [ROUND, POLIS, STREAM] = [testUuid(1), testUuid(2), testUuid(3)];
const [SUBJECT, MENTOR] = [testUuid(4), testUuid(5)];
const CLOSED: Round = {
  ...{ roundId: ROUND, app: 'open-school', polisId: POLIS },
  occasion: { kind: 'study-ended', key: SUBJECT, label: 'Учёба закончена' },
  refs: {
    ...{ streamId: STREAM, subjectId: SUBJECT, mentorId: MENTOR },
    subjectOutcome: 'completed_passed',
  },
  ...{ openedAt: 1, sheets: [], asked: 1, answered: 1 },
  closed: { by: 'all', at: 2 },
  answers: [
    {
      ...{ askedId: testUuid(6), personId: MENTOR, sheet: 'mentor' },
      ...{ finishedAt: 2, answered: true },
      said: [
        {
          ...{ part: 'student', personId: SUBJECT, question: 'text' },
          said: { words: 'Молодец' },
        },
      ],
    },
  ],
};

let ctx: ReturnType<typeof testAppContext>;
let roundMarks: RoundMarkRepoFake;
let polis: StubFacade<typeof QuestionnairesModuleDef>;

beforeEach(() => {
  ctx = testAppContext();
  roundMarks = new RoundMarkRepoFake();
  polis = new StubFacade(QuestionnairesModuleDef);
});

const answers = (round: Round) => polis.answer(GetRoundUcDef, () => ok(round));
const handle = (event: ReturnType<typeof notice>) =>
  new TellRoundEr(
    reviewDeps({ app: ctx.app, facades: [polis], roundMarks }),
    PeerReviewModuleDef,
  ).handle(event);
const notice = (app = 'open-school') => ({
  ...RoundNoticeEvents.closed.make({ app, roundId: ROUND, polisId: POLIS }),
  eventId: crypto.randomUUID(),
  ...{ occurredAt: TEST_NOW, aggregateId: ROUND, correlationId: 'c-1' },
  cause: { kind: 'request' as const, requestId: 'r-1' },
});
const mark = () => roundMarks.findById(ROUND);

describe('TellRoundEr', () => {
  it('круг отзывов закрыт — отметка и событие о человеке; повтор вести молчит', async () => {
    answers(CLOSED);

    await expectIdempotentReaction({
      event: notice(),
      deliver: handle,
      published: ctx.published,
      state: async () => (await mark())?.snapshot(),
    });

    expect((await mark())?.snapshot().toldAt).toBe(TEST_NOW);
    expect(ctx.published).toMatchObject([
      {
        name: 'peer-review.round-mark.told',
        payload: { roundId: ROUND, recipientId: SUBJECT },
      },
    ]);
  });

  it('круг чужого приложения — polis не спрашивают, отметки нет', async () => {
    expectOk(await handle(notice('polis')));

    expect(polis.received).toEqual([]);
    expect(await mark()).toBeUndefined();
  });

  it.each([
    [
      'повод не отзывы',
      { occasion: { kind: 'course-wish', key: 'к', label: 'Хочу на курс' } },
    ],
    [
      'круг ещё открыт — ответов нет',
      { closed: undefined, answers: undefined },
    ],
  ])('%s — отметки нет', async (_name, other) => {
    answers({ ...CLOSED, ...other });

    expectOk(await handle(notice()));

    expect(await mark()).toBeUndefined();
    expect(ctx.published).toEqual([]);
  });

  it('polis молчит — отказ наружу, отметки нет: весть повторят', async () => {
    polis.answer(GetRoundUcDef, () =>
      CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'questionnaires' }),
    );

    expectErr(await handle(notice()), 'SERVICE_UNAVAILABLE');

    expect(await mark()).toBeUndefined();
  });
});
