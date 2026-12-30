import { beforeEach, describe, expect, it } from 'bun:test';
import { DAY_MS } from '@o-scl/domain/peer-review';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import { testAppContext, testUuid } from 'dmg-core/testing';
import { MissedRounds } from './missed-rounds';
import { PolisWalk } from './polis-walk';
import { jobRun, NOON, STREAM, silent } from './round-mark.fixture';
import type { RoundOpeningResult } from './round-opening';

// Кого открывать и сколько раз спрашивать. Сам круг — тесты `RoundOpening`,
// молчание polis и передышка — `PolisWalk`.

const done = (who: string): StudyEnding => ({
  ...{ kind: 'completed', outcome: 'advanced', streamId: STREAM },
  ...{ userId: testUuid(who), studentId: testUuid(`запись ${who}`) },
});
const left = (who: string): StudyEnding => ({
  ...{ kind: 'abandoned', who: 'self', streamId: STREAM },
  ...{ userId: testUuid(who), studentId: testUuid(`запись ${who}`) },
});
const ANNA = done('Анна');
const BORIS = left('Борис');

let ctx: ReturnType<typeof testAppContext>;
let rounds: MissedRounds;
let endings: Result<readonly StudyEnding[], DomainError>;
let answer: Result<RoundOpeningResult, DomainError>;
/** Свой ответ о ком-то одном — вместо общего. */
let answers: Record<string, typeof answer>;
let since: number[];
let opened: StudyEnding[];

const run = async () => {
  opened = [];
  const report = await rounds.open(jobRun(), NOON, {
    endings: async (from) => {
      since.push(from);
      return endings;
    },
    open: async (ending, at) => {
      expect(at).toBe(NOON);
      opened.push(ending);
      return answers[ending.userId] ?? answer;
    },
  });
  return report;
};

beforeEach(() => {
  ctx = testAppContext();
  const deps = { app: ctx.app, pause: async () => {} };
  rounds = new MissedRounds(new PolisWalk(deps, 'job', 'потом'), (key) =>
    ctx.app.logger.warn('job', 'потока нет', key),
  );
  endings = ok([ANNA, BORIS]);
  answer = ok('opened');
  answers = {};
  since = [];
});

describe('MissedRounds', () => {
  it('открывает по окончаниям за три дня; срок круга — от открытия', async () => {
    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(since).toEqual([NOON - 3 * DAY_MS]);
    expect(opened).toEqual([ANNA, BORIS]);
  });

  it.each([
    ['opened', 2],
    ['exists', 0],
    ['closed', 0],
    ['no_stream', 0],
  ] as const)(
    '%s — исход окончательный: второй раз не спрашивает',
    async (outcome, processed) => {
      answer = ok(outcome);
      expect(await run()).toEqual({ processed, failed: 0 });

      expect(await run()).toEqual({ processed: 0, failed: 0 });
      expect(opened).toEqual([]);
    },
  );

  it('вернулся — ушёл снова: спрашивает опять', async () => {
    answer = ok('returned');
    expect(await run()).toEqual({ processed: 0, failed: 0 });

    answer = ok('opened');
    expect(await run()).toEqual({ processed: 2, failed: 0 });
  });

  it('тот же студент закончил после ухода — это другое окно', async () => {
    endings = ok([left('Анна')]);
    await run();
    endings = ok([left('Анна'), ANNA]);

    await run();

    expect(opened).toEqual([ANNA]);
  });

  it('polis молчит — остальные ждут; ответил — открыты все', async () => {
    answer = silent();
    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(opened).toEqual([ANNA]);

    answer = ok('opened');
    expect(await run()).toEqual({ processed: 2, failed: 0 });
  });

  it('об одном молчит всегда — следующий прогон открывает остальных', async () => {
    answers = { [ANNA.userId]: silent() };
    await run();

    expect(await run()).toEqual({ processed: 1, failed: 1 });
    expect(opened).toEqual([BORIS, ANNA]);
  });

  it('другой отказ — сбой этого круга, в следующий раз спрашивает снова', async () => {
    answer = CoreErrors.SERVER_INTERNAL.err();
    expect(await run()).toEqual({ processed: 0, failed: 2 });

    expect(await run()).toEqual({ processed: 0, failed: 2 });
  });

  it('потока нет — о каждом одна строка в журнал', async () => {
    answer = ok('no_stream');
    await run();
    await run();

    expect(ctx.logs).toHaveLength(2);
  });

  it('окончания не прочитать — открывать нечего', async () => {
    endings = silent();

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(opened).toEqual([]);
  });
});
