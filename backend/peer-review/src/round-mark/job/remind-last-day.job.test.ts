import { beforeEach, describe, expect, it } from 'bun:test';
import {
  DAY_MS,
  PeerReviewModuleDef,
  RemindLastDayJobDef,
} from '@o-scl/domain/peer-review';
import {
  ListRoundProgressUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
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
  MENTOR,
  NIGHT,
  NOON,
  openRound,
  ROUND,
  SUBJECT,
} from '../round-mark.fixture';
import { RoundMarkRepoFake } from '../round-mark.repo.fake';
import { RemindLastDayJob } from './remind-last-day.job';

// Какие круги и сколько раз. Последний ли день — `RoundTerm`, кто не закончил —
// `UnfinishedInRoundDqs`.

const HOUR_MS = 3_600_000;
const LAST_DAY = { expiresAt: NOON + DAY_MS };

let ctx: ReturnType<typeof testAppContext>;
let roundMarks: RoundMarkRepoFake;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let movedAt: number | undefined;
let pause: () => Promise<void>;

const open = (...items: ReturnType<typeof openRound>[]) =>
  polis.answer(ListRoundProgressUcDef, () => ok({ items }));

beforeEach(() => {
  ctx = testAppContext({ at: NOON });
  roundMarks = new RoundMarkRepoFake();
  polis = new StubFacade(QuestionnairesModuleDef);
  movedAt = undefined;
  pause = async () => {};
  open(openRound(LAST_DAY));
});

const run = async () =>
  expectOk(
    await new RemindLastDayJob(
      reviewDeps({
        ...{ app: ctx.app, facades: [polis], roundMarks },
        roundsMovedAt: async () => movedAt,
        pause: () => pause(),
      }),
      PeerReviewModuleDef,
    ).handle(Trace.forJob(RemindLastDayJobDef)),
  );

describe('RemindLastDayJob', () => {
  it('последний день — событие каждому без «Готово»; второй прогон — ничего', async () => {
    expect(await run()).toEqual({ processed: 1, failed: 0 });

    const reminders = [
      { roundId: ROUND, personId: MENTOR, progress: 'not_sent' },
      { roundId: ROUND, personId: SUBJECT, progress: 'not_written' },
    ].map((payload) => ({
      ...{ name: 'peer-review.round-mark.lastDay', payload },
    }));
    expect(ctx.published).toMatchObject(reminders);

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(ctx.published).toHaveLength(2);
    expect(roundMarks.saved).toHaveLength(1);
  });

  it('ночью — ничего, и polis не спрашивают', async () => {
    ctx = testAppContext({ at: NIGHT });

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(polis.received).toEqual([]);
  });

  it.each([
    ['до конца больше суток', { expiresAt: NOON + DAY_MS + 1 }],
    ['срока нет', {}],
    [
      'повод не отзывы',
      {
        ...LAST_DAY,
        occasion: { kind: 'course-wish', key: 'к', label: 'Хочу на курс' },
      },
    ],
  ])('%s — ни события, ни отметки', async (_, round) => {
    open(openRound(round));

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(ctx.published).toEqual([]);
    expect(roundMarks.saved).toEqual([]);
  });

  it('перенесённый круг — ни события, ни отметки', async () => {
    movedAt = openRound().openedAt + 1;

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(roundMarks.saved).toEqual([]);
  });

  it('21:00 настало посреди прогона — остальным не пишет', async () => {
    const at = NIGHT - 2.5 * HOUR_MS - 1;
    ctx = testAppContext({ at });
    const expiresAt = at + DAY_MS;
    open(
      openRound({ expiresAt }),
      openRound({ expiresAt, roundId: testUuid('второй') }),
    );
    pause = async () => ctx.setNow(at + 1);

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(roundMarks.saved).toHaveLength(1);
  });

  it('круги не прочитать — это сбой', async () => {
    polis.answer(ListRoundProgressUcDef, () =>
      CoreErrors.SERVER_INTERNAL.err(),
    );

    expect(await run()).toEqual({ processed: 0, failed: 1 });
  });

  it('негодный круг — его сбой, соседнему напомнили', async () => {
    const broken = { roundId: testUuid('чужой'), refs: {}, ...LAST_DAY };
    open(openRound(broken), openRound(LAST_DAY));

    expect(await run()).toEqual({ processed: 1, failed: 1 });

    expect(ctx.published).toHaveLength(2);
  });
});
