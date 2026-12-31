import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import {
  GetRoundUcDef,
  QuestionnairesModuleDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import { ok } from 'dmg-core';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  StubFacade,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { reviewDeps } from '../../peer-review.fixture';
import {
  closedRound,
  MENTOR,
  NIGHT,
  NOON,
  ROUND,
  SUBJECT,
  silent,
} from '../round-mark.fixture';
import { RoundMarkRepoFake } from '../round-mark.repo.fake';
import { TellRoundEr } from './tell-round.er';

// Реакция на весть «круг закрыт»: чей круг, прочесть, отметить. Кому что сказать —
// в тестах `ToldInRoundDqs`, путь через шину — в тестах сборки.

let ctx: ReturnType<typeof testAppContext>;
let movedAt: number | undefined;
let roundMarks: RoundMarkRepoFake;
let polis: StubFacade<typeof QuestionnairesModuleDef>;

beforeEach(() => {
  ctx = testAppContext({ at: NOON });
  movedAt = undefined;
  roundMarks = new RoundMarkRepoFake();
  polis = new StubFacade(QuestionnairesModuleDef);
});

const answers = (over?: Parameters<typeof closedRound>[0]) =>
  polis.answer(GetRoundUcDef, () => ok(closedRound(over)));
const handle = (event: ReturnType<typeof notice>) =>
  new TellRoundEr(
    reviewDeps({
      ...{ app: ctx.app, facades: [polis], roundMarks },
      roundsMovedAt: async () => movedAt,
    }),
    PeerReviewModuleDef,
  ).handle(event);
const notice = (app = 'open-school') => ({
  ...RoundNoticeEvents.closed.make({
    app,
    roundId: ROUND,
    polisId: testUuid('полис'),
  }),
  eventId: crypto.randomUUID(),
  ...{ occurredAt: NOON, aggregateId: ROUND, correlationId: 'c-1' },
  cause: { kind: 'request' as const, requestId: 'r-1' },
});
const mark = () => roundMarks.findById(ROUND);

describe('TellRoundEr', () => {
  it('круг отзывов закрыт — отметка и событие о человеке; повтор вести молчит', async () => {
    answers();

    await expectIdempotentReaction({
      event: notice(),
      deliver: handle,
      published: ctx.published,
      state: async () => (await mark())?.snapshot(),
    });

    expect((await mark())?.snapshot().toldAt).toBe(NOON);
    expect(ctx.published).toMatchObject([
      {
        name: 'peer-review.round-mark.told',
        payload: { roundId: ROUND, recipientId: SUBJECT },
      },
    ]);
  });

  it('вышел срок, а «Готово» не нажато — событие и тому, кто не успел', async () => {
    const [mentor] = closedRound().answers ?? [];
    if (!mentor) throw new Error('В круге нет ответа ментора');
    const { finishedAt: _, ...unfinished } = mentor;
    answers({
      closed: { by: 'expired', at: NOON - 1 },
      answers: [{ ...unfinished, answered: false, said: [] }],
    });

    expectOk(await handle(notice()));

    expect(ctx.published).toMatchObject([
      {
        name: 'peer-review.round-mark.missed',
        payload: { personId: MENTOR, closedAt: NOON - 1 },
      },
    ]);
  });

  it('круг закрылся ночью — отметка без «сказано», события нет; повтор ночью её не меняет', async () => {
    ctx = testAppContext({ at: NIGHT });
    answers();

    await expectIdempotentReaction({
      event: notice(),
      deliver: handle,
      published: ctx.published,
      state: async () => (await mark())?.snapshot(),
    });

    expect((await mark())?.snapshot()).toMatchObject({ createdAt: NIGHT });
    expect((await mark())?.snapshot().toldAt).toBeUndefined();
    expect(ctx.published).toEqual([]);
  });

  it('круг перенесён из прежнего окна — отметки нет: люди о нём уже знают', async () => {
    movedAt = closedRound().openedAt + 1;
    answers();

    expectOk(await handle(notice()));

    expect(await mark()).toBeUndefined();
    expect(ctx.published).toEqual([]);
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
    answers(other);

    expectOk(await handle(notice()));

    expect(await mark()).toBeUndefined();
    expect(ctx.published).toEqual([]);
  });

  it('polis молчит — отказ наружу, отметки нет: весть повторят', async () => {
    polis.answer(GetRoundUcDef, silent);

    expectErr(await handle(notice()), 'SERVICE_UNAVAILABLE');

    expect(await mark()).toBeUndefined();
  });
});
