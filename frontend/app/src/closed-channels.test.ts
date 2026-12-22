import { describe, expect, test } from 'bun:test';
import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { ClosedChannels } from './closed-channels';

// Закрытые лички для экранов: одно чтение на всех людей экрана, признак — у
// своего человека. Отказ чтения — закрытых нет, а не отказ экрана.

const MARINA = '00000000-0000-4000-8000-0000000c0001';
const ASKAR = '00000000-0000-4000-8000-0000000c0002';

/** Личка закрыта только у Аскара. */
const answered = () =>
  new ReadStub().answer(ListClosedChannelsUcDef, ok({ userIds: [ASKAR] }));

describe('закрытые лички для экрана', () => {
  test('закрыта у того, кто в ответе; нет в ответе — открыта', async () => {
    const closed = await ClosedChannels.read(answered().read, [MARINA, ASKAR]);

    expect(closed.has(ASKAR)).toBe(true);
    expect(closed.has(MARINA)).toBe(false);
  });

  test('одно чтение, список людей — как передан', async () => {
    const stub = answered();

    await ClosedChannels.read(stub.read, [ASKAR, MARINA]);

    expect(stub.calls).toEqual([
      { uc: 'listClosedChannels', input: { userIds: [ASKAR, MARINA] } },
    ]);
  });

  test('отказ чтения — закрытых нет ни у кого, без броска', async () => {
    const stub = new ReadStub().answer(
      ListClosedChannelsUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    const closed = await ClosedChannels.read(stub.read, [MARINA, ASKAR]);

    expect(closed.has(MARINA)).toBe(false);
    expect(closed.has(ASKAR)).toBe(false);
  });
});
