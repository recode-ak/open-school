import { describe, expect, mock, test } from 'bun:test';
import { GetUsersByIdsUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { err, GuestCaller, ok, SystemCaller, UserCaller } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { TelegramPeople } from './telegram-people';
import type { TelegramPeopleSpec } from './telegram-people.types';

// Личность и собеседник беседы: telegramId отправителя ↔ uuid человека.

const UUID = testUuid(1);
const KNOWN_TG = 1001;

const person = new UserCaller({ uuid: UUID } as never);

const setup = () => {
  const resolveByTelegramId = mock(async (telegramId: number) =>
    telegramId === KNOWN_TG ? person : new GuestCaller(),
  );
  const answer = mock<TelegramPeopleSpec['api']['dispatch']>(
    async (_module, command) => {
      const { userIds } = command.input as { userIds: string[] };
      return ok({
        users: userIds
          .filter((uuid) => uuid === UUID)
          .map((uuid) => ({
            uuid,
            name: 'Иван',
            telegramId: KNOWN_TG,
            createdAt: 1,
          })),
        unavailable: [],
      }) as never;
    },
  );
  const people = new TelegramPeople({
    api: { dispatch: answer },
    callers: { resolveByTelegramId } as never,
    channel: 'dmg-ui-dialog',
  });
  return { people, answer, resolveByTelegramId };
};

describe('TelegramPeople', () => {
  test('uuidOf известного отправителя — uuid человека', async () => {
    const { people } = setup();

    expect(await people.uuidOf(String(KNOWN_TG))).toBe(UUID);
  });

  test('uuidOf гостя — undefined', async () => {
    const { people } = setup();

    expect(await people.uuidOf('424242')).toBeUndefined();
  });

  test('uuidOf нецифрового отправителя — undefined без вызова резолвера', async () => {
    const { people, resolveByTelegramId } = setup();

    expect(await people.uuidOf('abc')).toBeUndefined();
    expect(resolveByTelegramId).not.toHaveBeenCalled();
  });

  test('uuidOf отправителя вне безопасного целого — undefined без вызова резолвера', async () => {
    const { people, resolveByTelegramId } = setup();

    expect(await people.uuidOf('12345678901234567890')).toBeUndefined();
    expect(resolveByTelegramId).not.toHaveBeenCalled();
  });

  test('peerOf известного человека — номер строкой, спрошен один раз от системы', async () => {
    const { people, answer } = setup();

    expect(await people.peerOf(UUID)).toBe(String(KNOWN_TG));
    expect(answer).toHaveBeenCalledTimes(1);
    const [module, command, caller] = answer.mock.calls[0] ?? [];
    expect(module).toBe(UserModuleDef);
    expect(command).toEqual(GetUsersByIdsUcDef.command({ userIds: [UUID] }));
    expect(caller).toBeInstanceOf(SystemCaller);
  });

  test('peerOf неизвестного uuid — undefined', async () => {
    const { people } = setup();

    expect(await people.peerOf(testUuid(9))).toBeUndefined();
  });

  test('peerOf при отказе чтения — исключение с кодом: сообщение не теряется молча', async () => {
    const { people, answer } = setup();
    answer.mockImplementation(
      async () => err({ code: 'INPUT_VALIDATION' }) as never,
    );

    await expect(people.peerOf(UUID)).rejects.toThrow('INPUT_VALIDATION');
  });
});
