import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import {
  ExpiryHours,
  OwnRounds,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { LocalZone } from '@o-scl/kernel';
import { ok } from 'dmg-core';
import { UnitOfWork } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  TempDir,
  testAppContext,
  testTrace,
} from 'dmg-core/testing';
import { RoundMarkJsonRepo } from '../infra/round-mark.json-repo';
import { closedRound, NIGHT, NOON, ROUND } from './round-mark.fixture';
import { RoundTelling } from './round-telling';

// Об одном круге говорят двое сразу: реакция на весть и сверка пропущенных. Обе
// прочли, что отметки нет; настоящее хранилище принимает одну. Кому что сказать —
// в тестах `ToldInRoundDqs`.

let tmp: TempDir;
let ctx: ReturnType<typeof testAppContext>;

beforeEach(() => {
  tmp = TempDir.create('round-telling-');
});
afterEach(() => tmp.dispose());

/** Оба дошли до записи, не видя друг друга; пишут по очереди. */
const both = async (at: number) => {
  ctx = testAppContext({ at });
  const marks = new RoundMarkJsonRepo(join(tmp.path, 'marks.json'));
  const telling = new RoundTelling({
    ...{ marks, rounds: new OwnRounds(undefined) },
    hours: new ExpiryHours(LocalZone.of('Asia/Almaty')),
    now: () => at,
    getRound: async () => ok(closedRound()),
  });
  const { outbox, clock } = ctx.app;
  const units = [1, 2].map(
    () =>
      new UnitOfWork({
        ...{ outbox, clock, trace: testTrace(), module: PeerReviewModuleDef },
      }),
  );
  for (const uow of units) expectOk(await telling.tell(ROUND, uow));
  const [first, second] = units as [UnitOfWork, UnitOfWork];
  expectOk(await first.commit());
  return { second: await second.commit(), marks };
};

describe('RoundTelling: двое об одном круге', () => {
  it('днём — событие одно, второму отказ версии', async () => {
    const { second } = await both(NOON);

    expectErr(second, 'VERSION_CONFLICT');
    expect(ctx.published).toHaveLength(1);
  });

  it('ночью — отметка одна, второму отказ версии, событий нет', async () => {
    const { second, marks } = await both(NIGHT);

    expectErr(second, 'VERSION_CONFLICT');
    expect(await marks.findUntold()).toHaveLength(1);
    expect(ctx.published).toEqual([]);
  });
});
