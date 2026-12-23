import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, err, ok } from 'dmg-core';
import { expectOk } from 'dmg-core/testing';
import { ReadStub } from 'dmg-ui/testing';
import { People } from './people';
import { userOf, usersFound } from './users-found.test-kit';

// Люди экрана: одно чтение на всех, дальше — вопросы по uuid. Номер Telegram не
// отдаёт ни один вопрос, ник — только `contactOf`.

const MARINA = userOf({
  uuid: '00000000-0000-4000-8000-0000000c0001',
  name: 'Марина Иванова',
  nameSource: 'given',
  nick: 'marina_u7',
  timeZone: 'Asia/Almaty',
  createdAt: Date.UTC(2026, 5, 1, 10),
});
/** Необязательных полей нет: ни ника, ни источника имени, ни пояса. */
const ASKAR = userOf({
  uuid: '00000000-0000-4000-8000-0000000c0002',
  name: 'Аскар',
});
const STRANGER = '00000000-0000-4000-8000-0000000c0009';

const answered = () =>
  new ReadStub().answer(GetUsersByIdsUcDef, usersFound(MARINA, ASKAR));

const refused = () =>
  new ReadStub().answer(
    GetUsersByIdsUcDef,
    err(CoreErrors.SERVER_INTERNAL.make()),
  );

const known = () =>
  People.readOrNone(answered().read, [MARINA.uuid, ASKAR.uuid, STRANGER]);

describe('люди экрана — вопросы', () => {
  test('имя — без остального', async () => {
    const people = await known();

    expect(people.nameOf(MARINA.uuid)).toBe('Марина Иванова');
    expect(people.nameOf(ASKAR.uuid)).toBe('Аскар');
  });

  test('человек для показа — без ника, пояса и номера', async () => {
    const people = await known();

    expect(people.personOf(MARINA.uuid)).toStrictEqual({
      uuid: MARINA.uuid,
      name: 'Марина Иванова',
      nameSource: 'given',
    });
    expect(people.personOf(ASKAR.uuid)).toStrictEqual({
      uuid: ASKAR.uuid,
      name: 'Аскар',
    });
  });

  test('человек для связи — он же с ником; ника нет — нет и ключа', async () => {
    const people = await known();

    expect(people.contactOf(MARINA.uuid)).toStrictEqual({
      uuid: MARINA.uuid,
      name: 'Марина Иванова',
      nick: 'marina_u7',
      nameSource: 'given',
    });
    expect(people.contactOf(ASKAR.uuid)).toStrictEqual({
      uuid: ASKAR.uuid,
      name: 'Аскар',
    });
  });

  test('день регистрации и пояс', async () => {
    const people = await known();

    expect(people.registeredAt(MARINA.uuid)).toBe(MARINA.createdAt);
    expect(people.timeZoneOf(MARINA.uuid)).toBe('Asia/Almaty');
    expect(people.timeZoneOf(ASKAR.uuid)).toBeUndefined();
  });

  test('неизвестный — undefined на любой вопрос', async () => {
    const people = await known();

    expect([
      people.nameOf(STRANGER),
      people.personOf(STRANGER),
      people.contactOf(STRANGER),
      people.registeredAt(STRANGER),
      people.timeZoneOf(STRANGER),
    ]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
});

describe('люди экрана — чтение', () => {
  test('одно чтение, список людей — как передан', async () => {
    const stub = answered();

    await People.read(stub.read, [ASKAR.uuid, MARINA.uuid]);

    expect(stub.calls).toEqual([
      { uc: 'getUsersByIds', input: { userIds: [ASKAR.uuid, MARINA.uuid] } },
    ]);
  });

  test('спрашивать не о ком — чтения нет, людей нет', async () => {
    const stub = answered();

    const people = await People.read(stub.read, []);

    expect(people.ok && people.value.nameOf(MARINA.uuid)).toBeUndefined();
    expect(stub.calls).toEqual([]);
  });

  test('иной отказ: read — отказ с его кодом, readOrNone — людей нет', async () => {
    const strict = await People.read(refused().read, [MARINA.uuid]);
    const soft = await People.readOrNone(refused().read, [MARINA.uuid]);

    expect(strict).toMatchObject({
      ok: false,
      error: { code: 'SERVER_INTERNAL' },
    });
    expect(soft.nameOf(MARINA.uuid)).toBeUndefined();
  });
});

describe('люди экрана — сервис молчит', () => {
  const silent = () =>
    new ReadStub().answer(
      GetUsersByIdsUcDef,
      CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'user' }),
    );
  const partly = () =>
    new ReadStub().answer(
      GetUsersByIdsUcDef,
      ok({ users: [MARINA], unavailable: [ASKAR.uuid] }),
    );

  test.each([
    ['read', People.read] as const,
    [
      'readOrNone',
      async (...args: Parameters<typeof People.readOrNone>) =>
        ok(await People.readOrNone(...args)),
    ] as const,
  ])(
    '%s: недоступны все — не отказ: экран открыт без имён, о каждом — SERVICE_UNAVAILABLE',
    async (_, read) => {
      const people = expectOk(
        await read(silent().read, [MARINA.uuid, ASKAR.uuid]),
      );

      for (const uuid of [MARINA.uuid, ASKAR.uuid]) {
        expect(people.nameOf(uuid)).toBeUndefined();
        expect(people.refusalOf(uuid)).toMatchObject({
          code: 'SERVICE_UNAVAILABLE',
          payload: { service: 'user' },
        });
      }
    },
  );

  test('недоступен один: остальные с именами, о нём — SERVICE_UNAVAILABLE, о неизвестном — USER_NOT_FOUND', async () => {
    const people = expectOk(
      await People.read(partly().read, [MARINA.uuid, ASKAR.uuid, STRANGER]),
    );

    expect(people.nameOf(MARINA.uuid)).toBe('Марина Иванова');
    expect(people.nameOf(ASKAR.uuid)).toBeUndefined();
    expect(people.refusalOf(ASKAR.uuid).code).toBe('SERVICE_UNAVAILABLE');
    expect(people.refusalOf(STRANGER)).toMatchObject({
      code: 'USER_NOT_FOUND',
      payload: { uuid: STRANGER },
    });
  });
});
