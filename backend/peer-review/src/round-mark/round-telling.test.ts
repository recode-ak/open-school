import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import {
  ExpiryHours,
  OwnRounds,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import { LocalZone } from '@o-scl/kernel';
import { ok } from 'dmg-core';
import { UnitOfWork } from 'dmg-core/app';
import { expectOk, TempDir, testAppContext, testTrace } from 'dmg-core/testing';
import { RoundMarkJsonRepo } from '../infra/round-mark.json-repo';
import { closedRound, NIGHT, NOON, ROUND } from './round-mark.fixture';
import { RoundMarkTurns } from './round-mark-turns';
import { RoundTelling } from './round-telling';

// Об одном круге говорят двое сразу: реакция на весть и сверка пропущенных. Очередь
// пускает их по одному, и второй видит, что уже сказано. Кому что сказать — в
// тестах `ToldInRoundDqs`.

let tmp: TempDir;
let ctx: ReturnType<typeof testAppContext>;

beforeEach(() => {
  tmp = TempDir.create('round-telling-');
});
afterEach(() => tmp.dispose());

/** Двое разом; ответ — кто из них сказал. */
const both = async (at: number) => {
  ctx = testAppContext({ at });
  const marks = new RoundMarkJsonRepo(join(tmp.path, 'marks.json'));
  const telling = new RoundTelling({
    ...{ marks, rounds: new OwnRounds(undefined) },
    turns: new RoundMarkTurns(new TaskTurnsFake()),
    hours: new ExpiryHours(LocalZone.of('Asia/Almaty')),
    now: () => at,
    getRound: async () => ok(closedRound()),
  });
  const { outbox, clock } = ctx.app;
  const tellOnce = () =>
    telling.tell(
      ROUND,
      new UnitOfWork({
        ...{ outbox, clock, trace: testTrace(), module: PeerReviewModuleDef },
      }),
    );
  const told = (await Promise.all([tellOnce(), tellOnce()])).map(expectOk);
  return { told, marks };
};

describe('RoundTelling: двое об одном круге', () => {
  it('днём — событие одно, второму говорить не о чем', async () => {
    const { told } = await both(NOON);

    expect(told).toEqual([true, false]);
    expect(ctx.published).toHaveLength(1);
  });

  it('ночью — отметка одна, событий нет, отказа тоже', async () => {
    const { told, marks } = await both(NIGHT);

    expect(told).toEqual([false, false]);
    expect(await marks.findUntold()).toHaveLength(1);
    expect(ctx.published).toEqual([]);
  });
});
