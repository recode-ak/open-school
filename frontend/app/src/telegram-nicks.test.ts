import { describe, expect, test } from 'bun:test';
import { GetTelegramNicksUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { TelegramNicks } from './telegram-nicks';

// Ники для экранов: одно чтение на всех людей экрана, каждому — свой ник.
// Отказ чтения — ников нет, а не отказ экрана.

const MARINA = '00000000-0000-4000-8000-0000000c0001';
const ASKAR = '00000000-0000-4000-8000-0000000c0002';
const NO_NICK = '00000000-0000-4000-8000-0000000c0003';

const answered = () =>
  new ReadStub().answer(
    GetTelegramNicksUcDef,
    ok({
      nicks: [
        { userId: MARINA, nick: 'marina_u7' },
        { userId: ASKAR, nick: 'askar_n' },
      ],
    }),
  );

describe('ники Telegram для экрана', () => {
  test('у каждого — свой ник; нет в ответе — undefined', async () => {
    const nicks = await TelegramNicks.read(answered().read, [
      MARINA,
      ASKAR,
      NO_NICK,
    ]);

    expect(nicks.of(MARINA)).toBe('marina_u7');
    expect(nicks.of(ASKAR)).toBe('askar_n');
    expect(nicks.of(NO_NICK)).toBeUndefined();
  });

  test('одно чтение, список людей — как передан', async () => {
    const stub = answered();

    await TelegramNicks.read(stub.read, [ASKAR, MARINA]);

    expect(stub.calls).toEqual([
      { uc: 'getTelegramNicks', input: { userIds: [ASKAR, MARINA] } },
    ]);
  });

  test('отказ чтения — ников нет, без броска', async () => {
    const stub = new ReadStub().answer(
      GetTelegramNicksUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    const nicks = await TelegramNicks.read(stub.read, [MARINA]);

    expect(nicks.of(MARINA)).toBeUndefined();
  });
});
