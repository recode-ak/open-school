import { describe, expect, it } from 'bun:test';
import { RoundErrors } from '@o-scl/domain/questionnaires/contract';
import { ok } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { RoundClosing } from './round-closing';
import { ROUND, silent } from './round-mark.fixture';

describe('RoundClosing', () => {
  it.each([
    ['открыт', ok({ closed: true }), 'closed'],
    ['закрыт раньше или вышел срок', ok({ closed: false }), 'over'],
    ['круга нет', RoundErrors.NOT_FOUND.err({ roundId: ROUND }), 'none'],
  ] as const)('%s → %p', async (_, answer, outcome) => {
    const closing = new RoundClosing(async () => answer);

    expect(expectOk(await closing.close(ROUND))).toBe(outcome);
  });

  it('polis молчит — отказ наружу', async () => {
    const closing = new RoundClosing(async () => silent());

    expectErr(await closing.close(ROUND), 'SERVICE_UNAVAILABLE');
  });
});
